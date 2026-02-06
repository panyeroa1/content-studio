import { useEffect, useRef, useState } from 'react';
import { Modality, LiveServerContent, LiveConnectConfig } from '@google/genai';
import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { useSettings, useLogStore, useTools, useUI } from '../../../lib/state';
import ControlTray from '../../console/control-tray/ControlTray';

export default function StreamingConsole() {
  const { client, setConfig, connected } = useLiveAPIContext();
  const { systemPrompt, voice, videoTopic, sessionDuration } = useSettings();
  const { tools } = useTools();
  const { isRecording } = useUI();
  const turns = useLogStore(state => state.turns);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  if (!compositeCanvasRef.current) {
    compositeCanvasRef.current = document.createElement('canvas');
  }

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [recordTime, setRecordTime] = useState(0);

  useEffect(() => {
    const sanitizedTools = tools
      .filter(t => t.isEnabled)
      .map(t => ({
        functionDeclarations: [{
          name: t.name,
          description: t.description,
          parameters: t.parameters
        }]
      }));

    const dynamicInstruction = `${systemPrompt}
      TOPIC: ${videoTopic}
      TARGET DURATION: Exactly ${sessionDuration} minutes.
      PACE: You are the director. Adjust your script and verbal guidance to ensure the presentation concludes perfectly within ${sessionDuration} minutes. 
      STRUCTURAL PHASES: Intro (10%), Core Analysis (70%), Verdict/Summary (20%).
      VOICE: You must maintain a professional yet engaging production tone.`;

    const config: LiveConnectConfig = {
      responseModalities: [Modality.AUDIO],
      speechConfig: { 
        voiceConfig: { 
          prebuiltVoiceConfig: { voiceName: voice } 
        } 
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction: dynamicInstruction,
      tools: sanitizedTools,
    };
    setConfig(config);
  }, [setConfig, systemPrompt, tools, voice, videoTopic, sessionDuration]);

  useEffect(() => {
    if (!connected) return;
    
    const interval = setInterval(() => {
      const source = screenRef.current?.srcObject ? screenRef.current : videoRef.current;
      if (source && canvasRef.current && source.readyState >= 2) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          canvasRef.current.width = source.videoWidth / 4;
          canvasRef.current.height = source.videoHeight / 4;
          ctx.drawImage(source, 0, 0, canvasRef.current.width, canvasRef.current.height);
          const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.5);
          const base64 = dataUrl.split(',')[1];
          client.sendRealtimeInput([{ mimeType: 'image/jpeg', data: base64 }]);
        }
      }
    }, 1000); 
    
    return () => clearInterval(interval);
  }, [connected, client]);

  useEffect(() => {
    let animationFrame: number;
    let timerInterval: number;

    if (isRecording) {
      setRecordTime(0);
      recordedChunksRef.current = [];
      const canvas = compositeCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = 1280;
      canvas.height = 720;

      const drawFrame = () => {
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (screenRef.current && screenRef.current.readyState >= 2) {
          ctx.drawImage(screenRef.current, 0, 0, canvas.width, canvas.height);
        }
        if (videoRef.current && videoRef.current.readyState >= 2) {
          const pipWidth = 320;
          const pipHeight = 180;
          const padding = 24;
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          ctx.strokeRect(canvas.width - pipWidth - padding, canvas.height - pipHeight - padding, pipWidth, pipHeight);
          ctx.drawImage(videoRef.current, canvas.width - pipWidth - padding, canvas.height - pipHeight - padding, pipWidth, pipHeight);
        }
        animationFrame = requestAnimationFrame(drawFrame);
      };
      drawFrame();

      const stream = canvas.captureStream(30);
      navigator.mediaDevices.getUserMedia({ audio: true }).then(audioStream => {
        audioStream.getAudioTracks().forEach(track => stream.addTrack(track));
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9,opus' });
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `studio-take-${videoTopic.replace(/\s+/g, '-').toLowerCase()}-${new Date().getTime()}.webm`;
          a.click();
          URL.revokeObjectURL(url);
        };
        recorder.start();
        timerInterval = window.setInterval(() => setRecordTime(prev => prev + 1), 1000);
      });
    } else {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      cancelAnimationFrame(animationFrame);
      clearInterval(timerInterval);
    }
    return () => {
      cancelAnimationFrame(animationFrame);
      clearInterval(timerInterval);
    };
  }, [isRecording, videoTopic]);

  useEffect(() => {
    const handleContent = (serverContent: LiveServerContent) => {
      const text = serverContent.modelTurn?.parts?.map((p: any) => p.text).filter(Boolean).join(' ') ?? '';
      if (!text) return;
      useLogStore.getState().addTurn({ role: 'agent', text, isFinal: true });
    };
    client.on('content', handleContent);
    return () => { client.off('content', handleContent); };
  }, [client]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [turns]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="studio-container">
      <div className="viewfinder-stage">
        <div className="screen-capture-area">
          <video ref={screenRef} autoPlay playsInline muted className="screen-video" />
          {!screenRef.current?.srcObject && (
             <div className="video-placeholder" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
               <span className="material-symbols-outlined" style={{ fontSize: '64px', marginBottom: '20px', opacity: 0.2 }}>screen_share</span>
               <p style={{ fontSize: '14px', fontWeight: 700, letterSpacing: '0.1em', opacity: 0.6 }}>AWAITING SOURCE FEED</p>
               <p style={{ fontSize: '11px', marginTop: '8px', opacity: 0.4 }}>ENABLE SCREEN CAPTURE TO COMMENCE PRODUCTION</p>
             </div>
          )}
          
          {isRecording && (
            <div className="recording-tally">
              <span className="dot"></span> 
              <span className="rec-text">REC</span>
              <span className="timer">{formatTime(recordTime)}</span>
            </div>
          )}
        </div>
        
        <div className="presenter-pip">
          <video ref={videoRef} autoPlay playsInline muted className="cam-video" />
          {!videoRef.current?.srcObject && (
            <div className="cam-placeholder" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 800, color: 'var(--text-muted)' }}>
              NO CAM
            </div>
          )}
        </div>

        <ControlTray videoRef={videoRef} screenRef={screenRef} />
      </div>

      <div className="teleprompter-sidebar">
        <div className="teleprompter-header">
          <h2>Teleprompter / Script</h2>
          <div className="signal-badge" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px', fontWeight: 800, color: connected ? 'var(--accent-green)' : 'var(--text-muted)' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>{connected ? 'sensors' : 'sensors_off'}</span>
            {connected ? 'LINKED' : 'OFFLINE'}
          </div>
        </div>
        <div className="teleprompter-content" ref={scrollRef}>
          {turns.length === 0 ? (
            <div className="waiting-text" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', marginTop: '60px', padding: '0 20px' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '40px', marginBottom: '20px', opacity: 0.2 }}>auto_awesome</span>
              <p style={{ fontWeight: 600 }}>Director Ready.</p>
              <p style={{ fontSize: '11px', marginTop: '12px', lineHeight: 1.6, opacity: 0.5 }}>Begin your production to receive real-time script guidance and pacing indicators for your {sessionDuration}m session.</p>
            </div>
          ) : (
            turns.map((t, i) => (
              <div key={i} className={`script-line ${t.role}`}>
                <span className="role-label">{t.role === 'agent' ? 'Director Gemini' : t.role.toUpperCase()}</span>
                <p>{t.text}</p>
              </div>
            ))
          )}
        </div>
      </div>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  );
}
