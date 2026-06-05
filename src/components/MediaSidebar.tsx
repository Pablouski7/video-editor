import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import { Film, Music, Play, Plus, Trash2 } from 'lucide-react';
import { MediaAsset, VideoClip, TimelineState } from '../types/editor';

interface MediaSidebarProps {
  assets: MediaAsset[];
  videoClips: VideoClip[];
  activeTab: 'media' | 'effects' | 'transitions';
  setActiveTab: (tab: 'media' | 'effects' | 'transitions') => void;
  timeline: TimelineState;
  selectedVideoClip: VideoClip | undefined;
  addVideoClip: (assetId: string) => void;
  addAudioClip: (assetId: string) => void;
  deleteAsset: (assetId: string) => void;
  updateVideoClip: (id: string, updates: Partial<VideoClip>) => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent) => void;
  draggingAsset: boolean;
  onPreviewAsset: (asset: MediaAsset) => void;
}

export default function MediaSidebar({
  assets,
  activeTab,
  setActiveTab,
  selectedVideoClip,
  addVideoClip,
  addAudioClip,
  deleteAsset,
  updateVideoClip,
  onFileChange,
  onDragOver,
  onDragLeave,
  onDrop,
  draggingAsset,
  onPreviewAsset,
}: MediaSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedEffect, setExpandedEffect] = useState<string | null>(null);

  return (
    <section className="media-panel">
      <div className="tabs-header">
        <button
          className={`tab-button ${activeTab === 'media' ? 'active' : ''}`}
          onClick={() => setActiveTab('media')}
        >
          Multimedia
        </button>
        <button
          className={`tab-button ${activeTab === 'effects' ? 'active' : ''}`}
          onClick={() => setActiveTab('effects')}
        >
          Efectos
        </button>
        <button
          className={`tab-button ${activeTab === 'transitions' ? 'active' : ''}`}
          onClick={() => setActiveTab('transitions')}
        >
          Transiciones
        </button>
      </div>

      <div className="tab-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
        {activeTab === 'media' && (
          <>
            <div className="panel-header" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)' }}>
              <h2 className="panel-title" style={{ fontSize: '0.9rem' }}>Archivos Locales</h2>
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => fileInputRef.current?.click()}
                style={{ width: '28px', height: '28px' }}
              >
                <Plus size={16} />
              </button>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                multiple
                accept="video/*,audio/*,image/*"
                onChange={onFileChange}
              />
            </div>

            {assets.length === 0 ? (
              <div
                className={`drag-drop-zone ${draggingAsset ? 'dragging' : ''}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{ margin: '16px' }}
              >
                <Film size={36} style={{ color: 'var(--color-primary)', marginBottom: '12px' }} />
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  Arrastra tus videos/audios aquí o haz clic para cargar
                </p>
              </div>
            ) : (
              <div className="assets-list" style={{ padding: '16px' }}>
                {assets.map((asset) => (
                  <div key={asset.id} className="asset-item" style={{ opacity: asset.element ? 1 : 0.75 }}>
                    <div className="asset-preview-thumb">
                      {asset.type === 'video' ? <Film size={20} /> : <Music size={20} />}
                    </div>
                    <div className="asset-info">
                      <div className="asset-name" title={asset.name}>{asset.name}</div>
                      <div className="asset-meta" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        {asset.type.toUpperCase()} • {asset.duration.toFixed(1)}s
                        {!asset.element && (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              color: '#ff4a4a',
                              background: 'rgba(255, 74, 74, 0.15)',
                              padding: '1px 5px',
                              borderRadius: '3px',
                              fontWeight: 600,
                            }}
                          >
                            Desconectado
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="asset-actions">
                      <button
                        className="btn btn-icon"
                        style={{ width: '24px', height: '24px' }}
                        title="Vista previa"
                        onClick={() => onPreviewAsset(asset)}
                        disabled={!asset.element}
                      >
                        <Play size={12} />
                      </button>
                      <button
                        className="btn btn-secondary btn-icon"
                        style={{ width: '28px', height: '28px' }}
                        title={asset.element ? 'Añadir a Línea de Tiempo' : 'Sube el archivo para volver a conectar'}
                        onClick={() => (asset.type === 'video' ? addVideoClip(asset.id) : addAudioClip(asset.id))}
                        disabled={!asset.element}
                      >
                        <Plus size={14} />
                      </button>
                      <button
                        className="btn btn-danger btn-icon"
                        style={{ width: '28px', height: '28px' }}
                        title="Eliminar"
                        onClick={() => deleteAsset(asset.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'effects' && (
          <div className="library-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="effect-card"
                onClick={() =>
                  selectedVideoClip &&
                  updateVideoClip(selectedVideoClip.id, {
                    filters: {
                      brightness: 1,
                      contrast: 1,
                      saturation: 1,
                      grayscale: 0,
                      sepia: 0,
                      invert: 0,
                      blur: 0,
                    },
                  })
                }
              >
                <div className="effect-thumb bg-normal">N</div>
                <span>Normal (Reset)</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="effect-card"
                onClick={() => {
                  if (selectedVideoClip) {
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, grayscale: 1 },
                    });
                    setExpandedEffect(expandedEffect === 'bw' ? null : 'bw');
                  }
                }}
              >
                <div className="effect-thumb bg-bw">B&W</div>
                <span>Blanco & Negro</span>
              </div>
              {expandedEffect === 'bw' && selectedVideoClip && (
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selectedVideoClip.filters.grayscale}
                  className="slider-custom"
                  onChange={(e) =>
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, grayscale: parseFloat(e.target.value) },
                    })
                  }
                />
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="effect-card"
                onClick={() => {
                  if (selectedVideoClip) {
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, sepia: 1 },
                    });
                    setExpandedEffect(expandedEffect === 'vintage' ? null : 'vintage');
                  }
                }}
              >
                <div className="effect-thumb bg-vintage">V</div>
                <span>Vintage</span>
              </div>
              {expandedEffect === 'vintage' && selectedVideoClip && (
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selectedVideoClip.filters.sepia}
                  className="slider-custom"
                  onChange={(e) =>
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, sepia: parseFloat(e.target.value) },
                    })
                  }
                />
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="effect-card"
                onClick={() => {
                  if (selectedVideoClip) {
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, invert: 1 },
                    });
                    setExpandedEffect(expandedEffect === 'invert' ? null : 'invert');
                  }
                }}
              >
                <div className="effect-thumb bg-invert">I</div>
                <span>Invertido</span>
              </div>
              {expandedEffect === 'invert' && selectedVideoClip && (
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selectedVideoClip.filters.invert}
                  className="slider-custom"
                  onChange={(e) =>
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, invert: parseFloat(e.target.value) },
                    })
                  }
                />
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="effect-card"
                onClick={() => {
                  if (selectedVideoClip) {
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, blur: 5 },
                    });
                    setExpandedEffect(expandedEffect === 'blur' ? null : 'blur');
                  }
                }}
              >
                <div className="effect-thumb bg-blur">B</div>
                <span>Desenfoque</span>
              </div>
              {expandedEffect === 'blur' && selectedVideoClip && (
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="1"
                  value={selectedVideoClip.filters.blur}
                  className="slider-custom"
                  onChange={(e) =>
                    updateVideoClip(selectedVideoClip.id, {
                      filters: { ...selectedVideoClip.filters, blur: parseInt(e.target.value) },
                    })
                  }
                />
              )}
            </div>
          </div>
        )}

        {activeTab === 'transitions' && (
          <div className="library-list">
            <div
              className="transition-card"
              onClick={() =>
                selectedVideoClip &&
                updateVideoClip(selectedVideoClip.id, { transition: { type: 'none', duration: 0 } })
              }
            >
              Ninguna
            </div>
            <div
              className="transition-card"
              onClick={() =>
                selectedVideoClip &&
                updateVideoClip(selectedVideoClip.id, { transition: { type: 'fade-black', duration: 1.0 } })
              }
            >
              Fundido a Negro
            </div>
            <div
              className="transition-card"
              onClick={() =>
                selectedVideoClip &&
                updateVideoClip(selectedVideoClip.id, { transition: { type: 'crossfade', duration: 1.0 } })
              }
            >
              Desvanecimiento Cruzado
            </div>
            <div
              className="transition-card"
              onClick={() =>
                selectedVideoClip &&
                updateVideoClip(selectedVideoClip.id, { transition: { type: 'slide-left', duration: 1.0 } })
              }
            >
              Desplazamiento Izquierda
            </div>
            <div
              className="transition-card"
              onClick={() => {
                if (selectedVideoClip) {
                  updateVideoClip(selectedVideoClip.id, { transition: { type: 'zoom-in', duration: 0.8 } });
                }
              }}
            >
              Zoom In
            </div>
            <div
              className="transition-card"
              onClick={() => {
                if (selectedVideoClip) {
                  updateVideoClip(selectedVideoClip.id, { transition: { type: 'wipe-right', duration: 1.0 } });
                }
              }}
            >
              Wipe Derecha
            </div>
            <div
              className="transition-card"
              onClick={() => {
                if (selectedVideoClip) {
                  updateVideoClip(selectedVideoClip.id, { transition: { type: 'push-up', duration: 0.8 } });
                }
              }}
            >
              Push Arriba
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
