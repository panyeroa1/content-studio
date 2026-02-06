
import { useUI } from '../lib/state';

export default function Header() {
  const { toggleSidebar, isRecording } = useUI();

  return (
    <header className={isRecording ? 'recording-active' : ''}>
      <div className="header-left" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        {/* Fix: Corrected property name from justifyCenter to justifyContent */}
        <div className="logo-icon" style={{ background: 'var(--accent-blue)', width: '32px', height: '32px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000' }}>
          <span className="material-symbols-outlined" style={{ fontWeight: 'bold' }}>auto_videocam</span>
        </div>
        <div>
          <h1>Studio Pro</h1>
          <p>AI Production Portal v2.5</p>
        </div>
      </div>
      <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        {isRecording && (
          <div className="live-status">
            <span className="dot" style={{ width: '6px', height: '6px', background: 'var(--accent-red)', borderRadius: '50%' }}></span>
            ON AIR
          </div>
        )}
        <button className="settings-button" onClick={toggleSidebar} title="Open Studio Settings">
          <span className="material-symbols-outlined">tune</span>
        </button>
      </div>
    </header>
  );
}
