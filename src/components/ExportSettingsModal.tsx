import React from 'react';
import { Download, X } from 'lucide-react';

export interface ExportSettings {
  width: number;
  height: number;
  fps: 24 | 30 | 60;
}

interface ExportSettingsModalProps {
  onConfirm: (settings: ExportSettings) => void;
  onCancel: () => void;
}

const PRESETS = [
  { label: '1080p (1920×1080)', width: 1920, height: 1080 },
  { label: '720p (1280×720)', width: 1280, height: 720 },
  { label: 'Vertical 9:16 (1080×1920)', width: 1080, height: 1920 },
  { label: 'Cuadrado 1:1 (1080×1080)', width: 1080, height: 1080 },
];

export default function ExportSettingsModal({ onConfirm, onCancel }: ExportSettingsModalProps) {
  const [selectedPreset, setSelectedPreset] = React.useState(0);
  const [fps, setFps] = React.useState<24 | 30 | 60>(30);

  const preset = PRESETS[selectedPreset];

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
        <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Configuración de exportación</span>
          <button className="btn btn-icon" onClick={onCancel}><X size={16} /></button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div className="section-title">Resolución</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {PRESETS.map((p, i) => (
                <label key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px', borderRadius: '6px', background: selectedPreset === i ? 'rgba(139,92,246,0.2)' : 'rgba(255,255,255,0.03)', border: `1px solid ${selectedPreset === i ? 'var(--color-primary)' : 'var(--border-light)'}` }}>
                  <input type="radio" name="preset" checked={selectedPreset === i} onChange={() => setSelectedPreset(i)} />
                  <span style={{ fontSize: '0.85rem' }}>{p.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="section-title">Fotogramas por segundo</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {([24, 30, 60] as const).map(f => (
                <button
                  key={f}
                  className={`btn ${fps === f ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFps(f)}
                  style={{ flex: 1 }}
                >
                  {f} fps
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
            <button className="btn btn-secondary" onClick={onCancel} style={{ flex: 1 }}>
              Cancelar
            </button>
            <button
              className="btn btn-primary"
              onClick={() => onConfirm({ width: preset.width, height: preset.height, fps })}
              style={{ flex: 1 }}
            >
              <Download size={16} /> Exportar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
