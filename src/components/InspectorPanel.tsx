import { Scissors, Sliders, Trash2 } from 'lucide-react';
import { VideoClip, AudioClip, TextOverlay, TimelineState } from '../types/editor';

interface InspectorPanelProps {
  selectedVideoClip: VideoClip | undefined;
  selectedAudioClip: AudioClip | undefined;
  selectedTextOverlay: TextOverlay | undefined;
  updateVideoClip: (id: string, updates: Partial<VideoClip>, skipHistory?: boolean) => void;
  updateAudioClip: (id: string, updates: Partial<AudioClip>, skipHistory?: boolean) => void;
  updateTextOverlay: (id: string, updates: Partial<TextOverlay>, skipHistory?: boolean) => void;
  deleteClip: (id: string, type: 'video' | 'audio' | 'text') => void;
  splitVideoClip: (clipId: string, time: number) => void;
  timeline: TimelineState;
  captureSnapshot: () => void;
}

export default function InspectorPanel({
  selectedVideoClip,
  selectedAudioClip,
  selectedTextOverlay,
  updateVideoClip,
  updateAudioClip,
  updateTextOverlay,
  deleteClip,
  splitVideoClip,
  timeline,
  captureSnapshot,
}: InspectorPanelProps) {
  return (
    <section className="inspector-panel">
      {/* Video Inspector */}
      {selectedVideoClip && (
        <div>
          <h3 className="section-title">Ajustes de Clip</h3>
          <p style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '16px' }} className="truncate">
            {selectedVideoClip.name}
          </p>

          <div className="property-group">
            <div className="property-label">
              <span>Volumen</span>
              <span>{Math.round(selectedVideoClip.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={selectedVideoClip.volume}
              className="slider-custom"
              onChange={(e) => updateVideoClip(selectedVideoClip.id, { volume: parseFloat(e.target.value) }, true)}
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div className="property-group">
            <div className="property-label">
              <span>Velocidad</span>
              <span>{selectedVideoClip.speed}x</span>
            </div>
            <select
              className="form-input"
              value={selectedVideoClip.speed}
              onChange={(e) => updateVideoClip(selectedVideoClip.id, { speed: parseFloat(e.target.value) })}
            >
              <option value="0.5">0.5x (Lento)</option>
              <option value="1">1.0x (Normal)</option>
              <option value="1.5">1.5x (Rápido)</option>
              <option value="2">2.0x (Doble)</option>
            </select>
          </div>

          <h4 className="section-title" style={{ marginTop: '20px' }}>Ajustes Visuales</h4>

          <div className="property-group">
            <div className="property-label">
              <span>Brillo</span>
              <span>{Math.round(selectedVideoClip.filters.brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={selectedVideoClip.filters.brightness}
              className="slider-custom"
              onChange={(e) =>
                updateVideoClip(selectedVideoClip.id, {
                  filters: { ...selectedVideoClip.filters, brightness: parseFloat(e.target.value) },
                }, true)
              }
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div className="property-group">
            <div className="property-label">
              <span>Contraste</span>
              <span>{Math.round(selectedVideoClip.filters.contrast * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={selectedVideoClip.filters.contrast}
              className="slider-custom"
              onChange={(e) =>
                updateVideoClip(selectedVideoClip.id, {
                  filters: { ...selectedVideoClip.filters, contrast: parseFloat(e.target.value) },
                }, true)
              }
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div className="property-group">
            <div className="property-label">
              <span>Desenfoque (Blur)</span>
              <span>{selectedVideoClip.filters.blur}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="15"
              step="1"
              value={selectedVideoClip.filters.blur}
              className="slider-custom"
              onChange={(e) =>
                updateVideoClip(selectedVideoClip.id, {
                  filters: { ...selectedVideoClip.filters, blur: parseInt(e.target.value) },
                }, true)
              }
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <h4 className="section-title" style={{ marginTop: '20px' }}>Transición</h4>

          {selectedVideoClip.transition.type !== 'none' && (
            <div className="property-group">
              <div className="property-label">
                <span>Duración</span>
                <span>{selectedVideoClip.transition.duration.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="2.0"
                step="0.1"
                value={selectedVideoClip.transition.duration}
                className="slider-custom"
                onChange={(e) =>
                  updateVideoClip(selectedVideoClip.id, {
                    transition: { ...selectedVideoClip.transition, duration: parseFloat(e.target.value) },
                  }, true)
                }
                onPointerUp={() => captureSnapshot()}
              />
            </div>
          )}

          {/* Sección de Transformación */}
          <div>
            <h4 className="section-title" style={{ marginTop: '20px' }}>Transformación</h4>
            <div className="property-group">
              <div className="property-label">
                <span>Escala</span>
                <span>{selectedVideoClip.transform.scale.toFixed(2)}x</span>
              </div>
              <input
                type="range" min="0.1" max="3" step="0.05"
                className="slider-custom"
                value={selectedVideoClip.transform.scale}
                onChange={e => updateVideoClip(selectedVideoClip.id, {
                  transform: { ...selectedVideoClip.transform, scale: Number(e.target.value) }
                }, true)}
                onPointerUp={() => captureSnapshot?.()}
              />
            </div>
            <div className="property-group">
              <div className="property-label">
                <span>Pan X</span>
                <span>{selectedVideoClip.transform.panX.toFixed(2)}</span>
              </div>
              <input
                type="range" min="-1" max="1" step="0.02"
                className="slider-custom"
                value={selectedVideoClip.transform.panX}
                onChange={e => updateVideoClip(selectedVideoClip.id, {
                  transform: { ...selectedVideoClip.transform, panX: Number(e.target.value) }
                }, true)}
                onPointerUp={() => captureSnapshot?.()}
              />
            </div>
            <div className="property-group">
              <div className="property-label">
                <span>Pan Y</span>
                <span>{selectedVideoClip.transform.panY.toFixed(2)}</span>
              </div>
              <input
                type="range" min="-1" max="1" step="0.02"
                className="slider-custom"
                value={selectedVideoClip.transform.panY}
                onChange={e => updateVideoClip(selectedVideoClip.id, {
                  transform: { ...selectedVideoClip.transform, panY: Number(e.target.value) }
                }, true)}
                onPointerUp={() => captureSnapshot?.()}
              />
            </div>
            <div className="property-group">
              <div className="property-label">
                <span>Crop X</span>
                <span>{(selectedVideoClip.transform.cropX * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range" min="0" max="0.9" step="0.01"
                className="slider-custom"
                value={selectedVideoClip.transform.cropX}
                onChange={e => updateVideoClip(selectedVideoClip.id, {
                  transform: { ...selectedVideoClip.transform, cropX: Number(e.target.value) }
                }, true)}
                onPointerUp={() => captureSnapshot?.()}
              />
            </div>
          </div>

          <div style={{ marginTop: '20px', display: 'flex', gap: '8px' }}>
            <button
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => splitVideoClip(selectedVideoClip.id, timeline.currentTime)}
            >
              <Scissors size={14} /> Cortar (Split)
            </button>
            <button
              className="btn btn-danger btn-icon"
              onClick={() => deleteClip(selectedVideoClip.id, 'video')}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Audio Inspector */}
      {selectedAudioClip && (
        <div>
          <h3 className="section-title">Ajustes de Audio</h3>
          <p style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '16px' }} className="truncate">
            {selectedAudioClip.name}
          </p>

          <div className="property-group">
            <div className="property-label">
              <span>Volumen</span>
              <span>{Math.round(selectedAudioClip.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={selectedAudioClip.volume}
              className="slider-custom"
              onChange={(e) => updateAudioClip(selectedAudioClip.id, { volume: parseFloat(e.target.value) }, true)}
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div style={{ marginTop: '20px' }}>
            <button
              className="btn btn-danger"
              style={{ width: '100%' }}
              onClick={() => deleteClip(selectedAudioClip.id, 'audio')}
            >
              <Trash2 size={14} /> Eliminar Clip
            </button>
          </div>
        </div>
      )}

      {/* Text Inspector */}
      {selectedTextOverlay && (
        <div>
          <h3 className="section-title">Editar Texto</h3>

          <div className="property-group">
            <div className="property-label"><span>Texto</span></div>
            <textarea
              className="form-input"
              style={{ height: '80px', resize: 'none' }}
              value={selectedTextOverlay.text}
              onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { text: e.target.value })}
            />
          </div>

          <div className="property-group">
            <div className="property-label">
              <span>Tamaño de Letra</span>
              <span>{selectedTextOverlay.style.fontSize}px</span>
            </div>
            <input
              type="range"
              min="16"
              max="80"
              value={selectedTextOverlay.style.fontSize}
              className="slider-custom"
              onChange={(e) =>
                updateTextOverlay(selectedTextOverlay.id, {
                  style: { ...selectedTextOverlay.style, fontSize: parseInt(e.target.value) },
                }, true)
              }
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div className="property-group">
            <div className="property-label">
              <span>Posición Vertical (Y)</span>
              <span>{selectedTextOverlay.y}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="95"
              value={selectedTextOverlay.y}
              className="slider-custom"
              onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { y: parseInt(e.target.value) }, true)}
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div className="property-group">
            <div className="property-label">
              <span>Posición Horizontal (X)</span>
              <span>{selectedTextOverlay.x}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="95"
              value={selectedTextOverlay.x}
              className="slider-custom"
              onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { x: parseInt(e.target.value) }, true)}
              onPointerUp={() => captureSnapshot()}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
            <div className="property-group">
              <div className="property-label"><span>Color Relleno</span></div>
              <input
                type="color"
                value={selectedTextOverlay.style.color}
                style={{ width: '100%', height: '36px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                onChange={(e) =>
                  updateTextOverlay(selectedTextOverlay.id, {
                    style: { ...selectedTextOverlay.style, color: e.target.value },
                  })
                }
              />
            </div>
            <div className="property-group">
              <div className="property-label"><span>Borde</span></div>
              <input
                type="color"
                value={selectedTextOverlay.style.strokeColor}
                style={{ width: '100%', height: '36px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                onChange={(e) =>
                  updateTextOverlay(selectedTextOverlay.id, {
                    style: { ...selectedTextOverlay.style, strokeColor: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <button
              className="btn btn-danger"
              style={{ width: '100%' }}
              onClick={() => deleteClip(selectedTextOverlay.id, 'text')}
            >
              <Trash2 size={14} /> Eliminar Texto
            </button>
          </div>
        </div>
      )}

      {!selectedVideoClip && !selectedAudioClip && !selectedTextOverlay && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: 'var(--text-dim)',
          }}
        >
          <Sliders size={40} style={{ marginBottom: '16px' }} />
          <p style={{ textAlign: 'center', fontSize: '0.85rem' }}>
            Selecciona un clip en la línea de tiempo para ver sus propiedades
          </p>
        </div>
      )}
    </section>
  );
}
