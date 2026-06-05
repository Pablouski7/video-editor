import { Loader2 } from 'lucide-react';
import React from 'react';

interface ExportModalProps {
  isExporting: boolean;
  exportProgress: number;
  children?: React.ReactNode;
}

export default function ExportModal({ isExporting, exportProgress, children }: ExportModalProps) {
  if (!isExporting) return null;

  return (
    <>
      <div className="modal-overlay">
        <div className="modal-content glass-panel">
          <h3 className="modal-header">Exportando Video</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Loader2
              size={24}
              className="pulse-active"
              style={{ color: 'var(--color-primary)', animation: 'spin 1.5s linear infinite' }}
            />
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: '0.9rem', marginBottom: '8px' }}>
                Renderizando composición localmente al {exportProgress}%
              </p>
              <div
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  height: '8px',
                  borderRadius: '4px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${exportProgress}%`,
                    background: 'var(--gradient-glow)',
                    height: '100%',
                    transition: 'width 0.2s ease-out',
                  }}
                />
              </div>
            </div>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textAlign: 'center' }}>
            Por favor, mantén esta ventana activa para asegurar una tasa de frames uniforme.
          </p>
          {children}
        </div>
      </div>
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}
