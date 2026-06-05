import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Music, Play, Plus, Trash2 } from 'lucide-react';
import { MediaAsset, VideoClip, TimelineState, VideoFilters, TransitionType } from '../types/editor';
import { normalizeTransition } from '../utils/videoProcessor';

interface MediaSidebarProps {
  assets: MediaAsset[];
  videoClips: VideoClip[];
  activeTab: 'media' | 'effects' | 'transitions';
  setActiveTab: (tab: 'media' | 'effects' | 'transitions') => void;
  timeline: TimelineState;
  selectedVideoClip: VideoClip | undefined;
  addVideoClip: (assetId: string, options?: number | { startInTimeline?: number; trackIndex?: number }) => void;
  addAudioClip: (assetId: string, options?: { startInTimeline?: number; trackIndex?: number }) => void;
  deleteAsset: (assetId: string) => void;
  updateVideoClip: (id: string, updates: Partial<VideoClip>, skipHistory?: boolean) => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent) => void;
  draggingAsset: boolean;
  onPreviewAsset: (asset: MediaAsset) => void;
  captureSnapshot: () => void;
}

type EffectPreset = {
  id: string;
  label: string;
  thumbClass: string;
  filters: VideoFilters;
  slider?: keyof VideoFilters;
  min?: number;
  max?: number;
  step?: number;
};

const BASE_FILTERS: VideoFilters = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  blur: 0,
};

const EFFECTS: EffectPreset[] = [
  { id: 'normal', label: 'Normal', thumbClass: 'bg-normal', filters: BASE_FILTERS },
  { id: 'bright', label: 'Brillo', thumbClass: 'bg-bright', filters: { ...BASE_FILTERS, brightness: 1.25 }, slider: 'brightness', min: 0, max: 2, step: 0.05 },
  { id: 'contrast', label: 'Contraste', thumbClass: 'bg-contrast', filters: { ...BASE_FILTERS, contrast: 1.35 }, slider: 'contrast', min: 0, max: 2, step: 0.05 },
  { id: 'saturate', label: 'Saturado', thumbClass: 'bg-saturate', filters: { ...BASE_FILTERS, saturation: 1.45 }, slider: 'saturation', min: 0, max: 2, step: 0.05 },
  { id: 'bw', label: 'Blanco y Negro', thumbClass: 'bg-bw', filters: { ...BASE_FILTERS, grayscale: 1 }, slider: 'grayscale', min: 0, max: 1, step: 0.05 },
  { id: 'sepia', label: 'Sepia', thumbClass: 'bg-vintage', filters: { ...BASE_FILTERS, sepia: 1 }, slider: 'sepia', min: 0, max: 1, step: 0.05 },
  { id: 'invert', label: 'Invertido', thumbClass: 'bg-invert', filters: { ...BASE_FILTERS, invert: 1 }, slider: 'invert', min: 0, max: 1, step: 0.05 },
  { id: 'blur', label: 'Blur', thumbClass: 'bg-blur', filters: { ...BASE_FILTERS, blur: 5 }, slider: 'blur', min: 0, max: 20, step: 1 },
  { id: 'cool', label: 'Cine Frio', thumbClass: 'bg-cool', filters: { ...BASE_FILTERS, brightness: 0.95, contrast: 1.15, saturation: 1.2 } },
  { id: 'warm', label: 'Calido', thumbClass: 'bg-warm', filters: { ...BASE_FILTERS, brightness: 1.08, contrast: 1.08, sepia: 0.25 } },
  { id: 'high', label: 'Alto Contraste', thumbClass: 'bg-high', filters: { ...BASE_FILTERS, contrast: 1.65, saturation: 1.15 }, slider: 'contrast', min: 0, max: 2, step: 0.05 },
  { id: 'fade', label: 'Washed', thumbClass: 'bg-fade', filters: { ...BASE_FILTERS, brightness: 1.15, contrast: 0.75, saturation: 0.8 }, slider: 'contrast', min: 0, max: 2, step: 0.05 },
  { id: 'vibrant', label: 'Vibrante', thumbClass: 'bg-vibrant', filters: { ...BASE_FILTERS, brightness: 1.05, contrast: 1.2, saturation: 1.7 }, slider: 'saturation', min: 0, max: 2, step: 0.05 },
];

const TRANSITIONS: { type: TransitionType; label: string; duration: number }[] = [
  { type: 'none', label: 'Ninguna', duration: 0 },
  { type: 'fade-black', label: 'Fundido Negro', duration: 1 },
  { type: 'crossfade', label: 'Crossfade', duration: 1 },
  { type: 'slide-left', label: 'Slide Izquierda', duration: 1 },
  { type: 'zoom-in', label: 'Zoom In', duration: 0.8 },
  { type: 'wipe-right', label: 'Wipe Derecha', duration: 1 },
  { type: 'push-up', label: 'Push Arriba', duration: 0.8 },
];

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
  captureSnapshot,
}: MediaSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedEffect, setExpandedEffect] = useState<string | null>(null);
  const [transitionEdge, setTransitionEdge] = useState<'in' | 'out'>('in');

  const selectedTransition = useMemo(
    () => normalizeTransition(selectedVideoClip?.transition),
    [selectedVideoClip?.transition]
  );

  const applyEffect = (effect: EffectPreset) => {
    if (!selectedVideoClip) return;
    updateVideoClip(selectedVideoClip.id, { filters: { ...effect.filters } });
    setExpandedEffect(effect.slider ? effect.id : null);
  };

  const applyTransition = (type: TransitionType, duration: number, skipHistory = false) => {
    if (!selectedVideoClip) return;
    const current = normalizeTransition(selectedVideoClip.transition);
    updateVideoClip(selectedVideoClip.id, {
      transition: {
        ...current,
        [transitionEdge]: { type, duration },
      },
    }, skipHistory);
  };

  const renderAssetThumb = (asset: MediaAsset) => {
    if (asset.type === 'video' && asset.thumbnails?.[0]) return <img src={asset.thumbnails[0]} alt="" />;
    if (asset.type === 'image' && asset.url) return <img src={asset.url} alt="" />;
    if (asset.type === 'audio') return <Music size={26} />;
    return asset.type === 'image' ? <ImageIcon size={24} /> : <Film size={24} />;
  };

  return (
    <section className="media-panel">
      <div className="tabs-header">
        <button className={`tab-button ${activeTab === 'media' ? 'active' : ''}`} onClick={() => setActiveTab('media')}>Multimedia</button>
        <button className={`tab-button ${activeTab === 'effects' ? 'active' : ''}`} onClick={() => setActiveTab('effects')}>Efectos</button>
        <button className={`tab-button ${activeTab === 'transitions' ? 'active' : ''}`} onClick={() => setActiveTab('transitions')}>Transiciones</button>
      </div>

      <div className="tab-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
        {activeTab === 'media' && (
          <>
            <div className="panel-header" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)' }}>
              <h2 className="panel-title" style={{ fontSize: '0.9rem' }}>Archivos Locales</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => fileInputRef.current?.click()} style={{ width: '28px', height: '28px' }}><Plus size={16} /></button>
              <input type="file" ref={fileInputRef} style={{ display: 'none' }} multiple accept="video/*,audio/*,image/*" onChange={onFileChange} />
            </div>

            {assets.length === 0 ? (
              <div className={`drag-drop-zone ${draggingAsset ? 'dragging' : ''}`} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} onClick={() => fileInputRef.current?.click()} style={{ margin: '16px' }}>
                <Film size={36} style={{ color: 'var(--color-primary)', marginBottom: '12px' }} />
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>Arrastra tus videos/audios aqui o haz clic para cargar</p>
              </div>
            ) : (
              <div className="assets-grid">
                {assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="asset-card"
                    draggable={!!asset.element}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData('application/x-veloedit-asset', JSON.stringify({ id: asset.id, type: asset.type }));
                    }}
                    style={{ opacity: asset.element ? 1 : 0.65 }}
                  >
                    <button className="asset-thumb" onClick={() => asset.element && onPreviewAsset(asset)} disabled={!asset.element} title="Vista previa">
                      {renderAssetThumb(asset)}
                      <span className="asset-kind">{asset.type}</span>
                    </button>
                    <div className="asset-name" title={asset.name}>{asset.name}</div>
                    <div className="asset-meta">{asset.duration.toFixed(1)}s</div>
                    <div className="asset-actions compact">
                      <button className="btn btn-secondary btn-icon" title="Anadir" disabled={!asset.element} onClick={() => asset.type === 'audio' ? addAudioClip(asset.id) : addVideoClip(asset.id)}><Plus size={13} /></button>
                      <button className="btn btn-icon" title="Vista previa" disabled={!asset.element} onClick={() => onPreviewAsset(asset)}><Play size={12} /></button>
                      <button className="btn btn-danger btn-icon" title="Eliminar" onClick={() => deleteAsset(asset.id)}><Trash2 size={13} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'effects' && (
          <div className="library-grid effects-grid">
            {EFFECTS.map(effect => {
              const active = selectedVideoClip && JSON.stringify(selectedVideoClip.filters) === JSON.stringify(effect.filters);
              const expanded = expandedEffect === effect.id && selectedVideoClip && effect.slider;
              return (
                <div key={effect.id} className="library-card-wrap">
                  <button className={`effect-card ${active ? 'active' : ''}`} onClick={() => applyEffect(effect)} disabled={!selectedVideoClip}>
                    <div className={`effect-thumb ${effect.thumbClass}`}>A</div>
                    <span>{effect.label}</span>
                  </button>
                  {expanded && (
                    <input
                      type="range"
                      min={effect.min}
                      max={effect.max}
                      step={effect.step}
                      value={selectedVideoClip.filters[effect.slider!]}
                      className="slider-custom"
                      onChange={(e) => updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, [effect.slider!]: Number(e.target.value) } }, true)}
                      onPointerUp={captureSnapshot}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'transitions' && (
          <div className="library-list">
            <div className="segmented-control">
              <button className={transitionEdge === 'in' ? 'active' : ''} onClick={() => setTransitionEdge('in')}>Entrada</button>
              <button className={transitionEdge === 'out' ? 'active' : ''} onClick={() => setTransitionEdge('out')}>Salida</button>
            </div>
            {TRANSITIONS.map(t => {
              const edge = selectedTransition[transitionEdge];
              const active = selectedVideoClip && edge.type === t.type;
              return (
                <div key={t.type} className="library-card-wrap">
                  <button
                    className={`transition-card ${active ? 'active' : ''}`}
                    draggable
                    disabled={!selectedVideoClip}
                    onDragStart={(e) => e.dataTransfer.setData('application/x-veloedit-transition', JSON.stringify({ type: t.type, edge: transitionEdge }))}
                    onClick={() => applyTransition(t.type, t.duration)}
                  >
                    <span>{t.label}</span>
                    {active && <strong>{edge.duration.toFixed(1)}s</strong>}
                  </button>
                  {active && t.type !== 'none' && (
                    <input
                      type="range"
                      min="0.1"
                      max="3"
                      step="0.1"
                      value={edge.duration}
                      className="slider-custom"
                      onChange={(e) => applyTransition(t.type, Number(e.target.value), true)}
                      onPointerUp={captureSnapshot}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
