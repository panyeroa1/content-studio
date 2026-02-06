/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { memo, ReactNode, useEffect, useState } from 'react';
import cn from 'classnames';
import { AudioRecorder } from '../../../lib/audio-recorder';
import { useUI } from '../../../lib/state';
import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';

export type ControlTrayProps = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  screenRef: React.RefObject<HTMLVideoElement | null>;
  children?: ReactNode;
};

function ControlTray({ videoRef, screenRef, children }: ControlTrayProps) {
  const [audioRecorder] = useState(() => new AudioRecorder());
  const [muted, setMuted] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [screenEnabled, setScreenEnabled] = useState(false);
  
  const { client, connected, connect, disconnect } = useLiveAPIContext();
  const { isRecording, setRecording } = useUI();

  useEffect(() => {
    const onData = (base64: string) => {
      client.sendRealtimeInput([{ mimeType: 'audio/pcm;rate=16000', data: base64 }]);
    };
    if (connected && !muted && audioRecorder) {
      audioRecorder.on('data', onData);
      audioRecorder.start();
    } else {
      audioRecorder.stop();
    }
    return () => { audioRecorder.off('data', onData); };
  }, [connected, client, muted, audioRecorder]);

  const toggleCamera = async () => {
    if (!camEnabled) {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCamEnabled(true);
    } else {
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      setCamEnabled(false);
    }
  };

  const toggleScreen = async () => {
    if (!screenEnabled) {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      if (screenRef.current) screenRef.current.srcObject = stream;
      setScreenEnabled(true);
      stream.getVideoTracks()[0].onended = () => setScreenEnabled(false);
    } else {
      const stream = screenRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(t => t.stop());
      if (screenRef.current) screenRef.current.srcObject = null;
      setScreenEnabled(false);
    }
  };

  return (
    <section className="control-tray">
      <nav className="actions-nav">
        <button className={cn('action-button', { active: camEnabled })} onClick={toggleCamera}>
          <span className="material-symbols-outlined">{camEnabled ? 'videocam' : 'videocam_off'}</span>
        </button>
        <button className={cn('action-button', { active: screenEnabled })} onClick={toggleScreen}>
          <span className="material-symbols-outlined">{screenEnabled ? 'present_to_all' : 'cancel_presentation'}</span>
        </button>
        <button className={cn('action-button mic-button', { muted })} onClick={() => setMuted(!muted)}>
          <span className="material-symbols-outlined">{muted ? 'mic_off' : 'mic'}</span>
        </button>
        <button className={cn('action-button record-button', { recording: isRecording })} onClick={() => setRecording(!isRecording)}>
          <span className="material-symbols-outlined">fiber_manual_record</span>
        </button>
      </nav>

      <div className={cn('connection-container', { connected })}>
        <button className={cn('action-button connect-toggle', { connected })} onClick={connected ? disconnect : connect}>
          <span className="material-symbols-outlined">{connected ? 'stop' : 'play_arrow'}</span>
        </button>
        <span className="text-indicator">{connected ? 'LIVE STUDIO' : 'OFFLINE'}</span>
      </div>
    </section>
  );
}

export default memo(ControlTray);