import { useSettings, useUI, useTools, Template, useLogStore } from '../lib/state';
import c from 'classnames';
import { AVAILABLE_VOICES } from '../lib/constants';
import { useLiveAPIContext } from '../contexts/LiveAPIContext';
import { GoogleGenAI } from '@google/genai';
import { useState } from 'react';

// FIX: Removed local AIStudio interface and Window augmentation as they conflict with pre-configured types in the environment.
// Using (window as any).aistudio for API key selection methods to ensure compatibility and resolve property/type modifier collisions.

export default function Sidebar() {
  const { isSidebarOpen, toggleSidebar, setGeneratingThumbnail, isGeneratingThumbnail, setThumbnailUrl, thumbnailUrl } = useUI();
  const { systemPrompt, voice, videoTopic, sessionDuration, setSystemPrompt, setVoice, setVideoTopic, setSessionDuration } = useSettings();
  const { template, setTemplate } = useTools();
  const { connected } = useLiveAPIContext();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFetchingTrend, setIsFetchingTrend] = useState(false);

  /**
   * TRENDING AGENT: Fetches daily hot topics and triggers dynamic prompt generation.
   */
  const fetchTrendingTopic = async () => {
    setErrorMessage(null);
    setIsFetchingTrend(true);
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      // 1. Fetch current trend using Google Search grounding
      const trendResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: 'Search for the top trending AI or tech web-app release in the last 24 hours. Provide a 5-word headline.',
        config: { tools: [{ googleSearch: {} }] }
      });
      
      const headline = trendResponse.text?.trim() || "The Future of AI Interactivity";
      setVideoTopic(headline);

      const chunks = trendResponse.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks && chunks.length > 0) {
        const urls = chunks
          .map((chunk: any) => chunk.web?.uri)
          .filter(Boolean);
        
        if (urls.length > 0) {
          useLogStore.getState().addTurn({
            role: 'system',
            text: `Trending topic sources found: ${urls.join(', ')}`,
            isFinal: true,
          });
        }
      }

      // 2. Generate a Dynamic Director Prompt based on that trend
      const promptResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Create a professional YouTube director personality for a ${sessionDuration}-minute video about "${headline}". 
        Include a specific persona name and a unique production style (e.g. "Cinematic Documentary" or "Fast-Paced Hype Review"). 
        Outline exactly how to structure a ${sessionDuration} minute segment with specific time stamps for Intro, Demo, and Outro.`,
      });

      if (promptResponse.text) {
        setSystemPrompt(promptResponse.text.trim());
      }
    } catch (e: any) {
      console.error("Trend Agent failed", e);
      setErrorMessage(e.message || "Failed to fetch production trends.");
    } finally {
      setIsFetchingTrend(false);
    }
  };

  /**
   * THUMBNAIL AGENT: Intelligent two-stage generation.
   */
  const generateThumbnail = async () => {
    setErrorMessage(null);
    const hasKey = await (window as any).aistudio.hasSelectedApiKey();
    if (!hasKey) {
      await (window as any).aistudio.openSelectKey();
    }

    setGeneratingThumbnail(true);
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    try {
      // Stage 1: Intelligence - Synthesize an artistic prompt
      const intelligentPromptResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Create a hyper-detailed cinematic image prompt for a 16:9 professional YouTube thumbnail about "${videoTopic}". 
        Describe the lighting (e.g. "volumetric neon orange"), camera angle (e.g. "macro low angle"), and focal point. 
        Ensure a high-end tech aesthetic. Do not include any text in the image.`,
      });

      const finalImagePrompt = intelligentPromptResponse.text?.trim() || `Professional YouTube thumbnail for ${videoTopic}, tech style, 4k.`;

      // Stage 2: Render - Invoke Pro model for 16:9 high-quality render
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-image-preview',
        contents: {
          parts: [{ text: finalImagePrompt }]
        },
        config: { 
          imageConfig: { 
            aspectRatio: "16:9", 
            imageSize: "1K" 
          } 
        }
      });
      
      const parts = response.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData) {
          setThumbnailUrl(`data:image/png;base64,${part.inlineData.data}`);
          setErrorMessage(null);
          break;
        }
      }
    } catch (e: any) {
      console.error("Thumbnail generation failed", e);
      if (e.message?.includes('RESOURCE_EXHAUSTED')) {
        setErrorMessage("Quota exceeded. A paid API key project is required for high-quality thumbnail generation.");
      } else if (e.message?.includes('not found') || e.message?.includes('permission')) {
        setErrorMessage("Permission denied. Ensure you've selected a valid API key from a paid project via the dialog.");
        await (window as any).aistudio.openSelectKey();
      } else {
        setErrorMessage(e.message || "Neural Thumbnail Agent encountered an error.");
      }
    } finally {
      setGeneratingThumbnail(false);
    }
  };

  const handleDurationChange = (val: string) => {
    let num = parseInt(val, 10);
    if (isNaN(num)) return;
    num = Math.max(1, Math.min(5, num));
    setSessionDuration(num);
  };

  return (
    <aside className={c('sidebar', { open: isSidebarOpen })}>
      <div className="sidebar-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="material-symbols-outlined" style={{ color: 'var(--accent-blue)', fontSize: '24px' }}>settings_input_component</span>
          <h3>Studio Control</h3>
        </div>
        <button onClick={toggleSidebar} className="close-button" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>
      
      <div className="sidebar-content">
        {errorMessage && (
          <div className="sidebar-error-banner">
            <span className="material-symbols-outlined">report</span>
            <div className="error-text">
              <p>{errorMessage}</p>
              {errorMessage.includes("Quota") && (
                <button onClick={() => (window as any).aistudio.openSelectKey()} className="btn-reselect">Reselect Paid Project</button>
              )}
            </div>
          </div>
        )}

        <div className="pipeline-card">
          <div className="card-header">
            <span className="material-symbols-outlined">timer</span>
            <label>Production Timer</label>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <select style={{ flex: 1 }} value={sessionDuration} onChange={(e) => setSessionDuration(Number(e.target.value))} disabled={connected}>
              <option value={1}>1 Minute</option>
              <option value={2}>2 Minutes</option>
              <option value={3}>3 Minutes</option>
              <option value={5}>5 Minutes</option>
            </select>
            <input 
              style={{ width: '70px', textAlign: 'center', padding: '10px' }}
              type="number" 
              min="1" 
              max="5" 
              value={sessionDuration} 
              onChange={(e) => handleDurationChange(e.target.value)}
              disabled={connected}
            />
          </div>
          <p className="card-hint">Manual override enabled. Target session: {sessionDuration}m.</p>
        </div>

        <div className="pipeline-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <span className="material-symbols-outlined">trending_up</span>
              <label>Topic Intelligence</label>
            </div>
            <button onClick={fetchTrendingTopic} className="trend-agent-btn" disabled={connected || isFetchingTrend}>
              <span className={c("material-symbols-outlined", { "loading-icon": isFetchingTrend })}>
                {isFetchingTrend ? 'autorenew' : 'bolt'}
              </span>
              {isFetchingTrend ? 'Analyzing' : 'Trend Agent'}
            </button>
          </div>
          <input 
            type="text" 
            className="modern-input"
            value={videoTopic} 
            onChange={(e) => setVideoTopic(e.target.value)} 
            placeholder="e.g. Next-Gen WebXR Teardown"
            disabled={connected}
          />
        </div>

        <div className="pipeline-card thumbnail-card">
          <div className="card-header" style={{ marginBottom: '16px' }}>
            <span className="material-symbols-outlined">image_search</span>
            <label>Neural Thumbnail Architect</label>
          </div>
          
          {thumbnailUrl ? (
            <div className="thumbnail-preview-container">
              <img src={thumbnailUrl} alt="Thumbnail preview" />
              <div className="thumbnail-overlay-actions">
                <button onClick={() => setThumbnailUrl(null)} className="btn-icon-label">
                  <span className="material-symbols-outlined">refresh</span>
                  Regen
                </button>
                <a href={thumbnailUrl} download="thumbnail.png" className="btn-icon-label primary">
                  <span className="material-symbols-outlined">download</span>
                  Export 4K
                </a>
              </div>
            </div>
          ) : (
            <button 
              className={c('generate-btn-pro', { loading: isGeneratingThumbnail })} 
              onClick={generateThumbnail}
              disabled={isGeneratingThumbnail}
            >
              <span className={c("material-symbols-outlined", { "loading-icon": isGeneratingThumbnail })}>
                {isGeneratingThumbnail ? 'cycle' : 'palette'}
              </span>
              {isGeneratingThumbnail ? 'Synthesizing Render...' : 'Generate 4K Thumbnail'}
            </button>
          )}
          <p className="card-hint">Powered by Gemini 3 Pro Vision. Requires paid project.</p>
        </div>

        <div className="pipeline-card">
          <div className="card-header">
            <span className="material-symbols-outlined">psychology</span>
            <label>Director Agent Logic</label>
          </div>
          <textarea
            className="modern-textarea"
            value={systemPrompt}
            onChange={e => setSystemPrompt(e.target.value)}
            rows={5}
            disabled={connected}
            placeholder="Agent behavior and script constraints..."
          />
        </div>

        <div className="pipeline-card">
          <div className="card-header">
            <span className="material-symbols-outlined">record_voice_over</span>
            <label>Production Narrator</label>
          </div>
          <select value={voice} onChange={e => setVoice(e.target.value)} disabled={connected}>
            {AVAILABLE_VOICES.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
        
        <div style={{ padding: '20px 10px', marginTop: 'auto' }}>
           <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="billing-link" style={{ fontSize: '10px', display: 'flex', alignItems: 'center', gap: '8px', opacity: 0.6, color: 'inherit', textDecoration: 'none' }}>
             <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>info</span>
             Image generation requires a paid Google Cloud project.
           </a>
        </div>
      </div>
    </aside>
  );
}