import React, { useRef, useEffect, useState } from 'react';
import { 
  Play, 
  Pause, 
  SkipBack, 
  Scissors, 
  Volume2, 
  Plus, 
  Trash2, 
  Type, 
  Download, 
  Film, 
  Music, 
  Sliders,
  Loader2,
  Undo,
  Magnet,
  Copy
} from 'lucide-react';

import { useVideoEditor } from './hooks/useVideoEditor';
import { exportVideoProject } from './utils/videoExporter';
import { TransitionType } from './types/editor';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const {
    assets,
    videoClips,
    audioClips,
    textOverlays,
    timeline,
    isExporting,
    exportProgress,
    setIsExporting,
    setExportProgress,
    addAsset,
    deleteAsset,
    addVideoClip,
    updateVideoClip,
    splitVideoClip,
    addAudioClip,
    updateAudioClip,
    addTextOverlay,
    updateTextOverlay,
    deleteClip,
    togglePlay,
    seek,
    setZoom,
    selectElement,
    clearTimeline,
    setAssets,
    setVideoClips,
    setAudioClips,
    setTextOverlays,
    setTimeline
  } = useVideoEditor(canvasRef);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draggingAsset, setDraggingAsset] = useState(false);
  
  const [dragState, setDragState] = useState<{
    id: string;
    type: 'video' | 'audio' | 'text';
    initialMouseX: number;
    initialStart: number;
    mode: 'move' | 'trim-start' | 'trim-end';
    initialDuration: number;
    initialMediaStart: number;
  } | null>(null);

  // New UI states
  const [isSnappingEnabled, setIsSnappingEnabled] = useState(true);
  const [snapLine, setSnapLine] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    id: string;
    type: 'video' | 'audio' | 'text';
  } | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [activeTab, setActiveTab] = useState<'media' | 'effects' | 'transitions'>('media');
  const [expandedEffect, setExpandedEffect] = useState<string | null>(null);

  // Canvas rendering is now handled directly by the RAF loop inside useVideoEditor.
  // No useEffect needed here — this eliminates the React state→effect delay.

  // Project JSON Import/Export references and functions
  const fileProjectInputRef = useRef<HTMLInputElement | null>(null);

  const saveProject = () => {
    const projectData = {
      version: '1.0',
      timeline: {
        zoom: timeline.zoom,
        duration: timeline.duration,
      },
      assets: assets.map(a => ({
        id: a.id,
        name: a.name,
        type: a.type,
        duration: a.duration,
        width: a.width,
        height: a.height
      })),
      videoClips,
      audioClips,
      textOverlays
    };
    
    const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veloedit_project_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const loadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.version !== '1.0') {
          alert('Versión de proyecto no soportada');
          return;
        }
        
        // Re-construct state - initially disconnected until user uploads files
        const loadedAssets = (data.assets || []).map((a: any) => ({
          ...a,
          url: '',
          file: new File([], a.name, { type: a.type === 'video' ? 'video/mp4' : 'audio/mp3' })
        }));
        
        setAssets(loadedAssets);
        setVideoClips(data.videoClips || []);
        setAudioClips(data.audioClips || []);
        setTextOverlays(data.textOverlays || []);
        setTimeline(prev => ({
          ...prev,
          zoom: data.timeline?.zoom || prev.zoom,
          duration: data.timeline?.duration || prev.duration,
          selectedId: null,
          selectedType: null,
          currentTime: 0,
          isPlaying: false
        }));
        
        alert('Proyecto cargado. Sube de nuevo tus archivos con los mismos nombres para continuar editándolos.');
      } catch (err) {
        console.error(err);
        alert('Error al cargar el archivo de proyecto.');
      }
    };
    reader.readAsText(file);
    // Reset file input value
    e.target.value = '';
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
         activeEl.tagName === 'TEXTAREA' ||
         activeEl.getAttribute('contenteditable') === 'true')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        if (timeline.selectedId && timeline.selectedType) {
          e.preventDefault();
          deleteClip(timeline.selectedId, timeline.selectedType);
        }
      } else if (e.code === 'KeyS') {
        if (timeline.selectedId && timeline.selectedType === 'video') {
          e.preventDefault();
          splitVideoClip(timeline.selectedId, timeline.currentTime);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, deleteClip, splitVideoClip, timeline.selectedId, timeline.selectedType, timeline.currentTime]);

  // Handle document-level mouse move/up for timeline dragging
  useEffect(() => {
    if (!dragState) return;

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - dragState.initialMouseX;
      const deltaTime = deltaX / timeline.zoom;

      let newStart = 0;
      let newDuration = 0;
      let newMediaStart = 0;
      let snappedTime: number | null = null;

      const getSnapPoints = () => {
        const points = [0, timeline.currentTime];
        videoClips.forEach(c => { if(c.id !== dragState.id) { points.push(c.startInTimeline, c.startInTimeline + c.duration); } });
        audioClips.forEach(c => { if(c.id !== dragState.id) { points.push(c.startInTimeline, c.startInTimeline + c.duration); } });
        textOverlays.forEach(c => { if(c.id !== dragState.id) { points.push(c.startInTimeline, c.startInTimeline + c.duration); } });
        return points;
      };

      if (dragState.mode === 'move') {
        newStart = Math.max(0, dragState.initialStart + deltaTime);
        
        if (isSnappingEnabled) {
          const snapPoints = getSnapPoints();
          let closestDist = 0.5; // 0.5s threshold
          snapPoints.forEach(p => {
             const currentEnd = newStart + dragState.initialDuration;
             if (Math.abs(newStart - p) < closestDist) {
               closestDist = Math.abs(newStart - p);
               snappedTime = p;
               newStart = p;
             } else if (Math.abs(currentEnd - p) < closestDist) {
               closestDist = Math.abs(currentEnd - p);
               snappedTime = p;
               newStart = p - dragState.initialDuration;
             }
          });
        }
        setSnapLine(snappedTime);

        if (dragState.type === 'video') {
          updateVideoClip(dragState.id, { startInTimeline: Math.max(0, newStart) });
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, { startInTimeline: Math.max(0, newStart) });
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, { startInTimeline: Math.max(0, newStart) });
        }
      } else if (dragState.mode === 'trim-end') {
        newDuration = Math.max(0.2, dragState.initialDuration + deltaTime);
        
        if (isSnappingEnabled) {
          const snapPoints = getSnapPoints();
          let closestDist = 0.5;
          const currentEnd = dragState.initialStart + newDuration;
          
          snapPoints.forEach(p => {
             if (Math.abs(currentEnd - p) < closestDist && p > dragState.initialStart + 0.2) {
               closestDist = Math.abs(currentEnd - p);
               snappedTime = p;
               newDuration = p - dragState.initialStart;
             }
          });
        }
        setSnapLine(snappedTime);

        if (dragState.type === 'video') {
          updateVideoClip(dragState.id, { duration: newDuration });
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, { duration: newDuration });
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, { duration: newDuration });
        }
      } else if (dragState.mode === 'trim-start') {
        const deltaTimeTrim = Math.min(dragState.initialDuration - 0.2, deltaTime);
        newStart = Math.max(0, dragState.initialStart + deltaTimeTrim);
        
        if (isSnappingEnabled) {
          const snapPoints = getSnapPoints();
          let closestDist = 0.5;
          snapPoints.forEach(p => {
             if (Math.abs(newStart - p) < closestDist && p <= dragState.initialStart + dragState.initialDuration - 0.2) {
               closestDist = Math.abs(newStart - p);
               snappedTime = p;
               newStart = Math.max(0, p);
             }
          });
        }
        setSnapLine(snappedTime);

        newDuration = dragState.initialDuration - (newStart - dragState.initialStart);
        newMediaStart = Math.max(0, dragState.initialMediaStart + (newStart - dragState.initialStart));

        if (dragState.type === 'video') {
          updateVideoClip(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration,
            startInMedia: newMediaStart
          });
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration,
            startInMedia: newMediaStart
          });
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration
          });
        }
      }
    };

    const handleMouseUp = () => {
      setDragState(null);
      setSnapLine(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragState, timeline.zoom, isSnappingEnabled, videoClips, audioClips, textOverlays, timeline.currentTime, updateVideoClip, updateAudioClip, updateTextOverlay]);

  // Asset load handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      for (let i = 0; i < e.target.files.length; i++) {
        await addAsset(e.target.files[i]);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingAsset(true);
  };

  const handleDragLeave = () => {
    setDraggingAsset(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingAsset(false);
    if (e.dataTransfer.files) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        await addAsset(e.dataTransfer.files[i]);
      }
    }
  };

  // Export video trigger
  const handleExport = async () => {
    if (!canvasRef.current || videoClips.length === 0) return;
    try {
      setIsExporting(true);
      setExportProgress(0);
      
      const blob = await exportVideoProject({
        canvas: canvasRef.current,
        duration: timeline.duration, // actual timeline duration
        clips: videoClips,
        assets,
        textOverlays,
        fps: 30,
        onProgress: (prog) => setExportProgress(prog)
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `veloedit_export_${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert("Error al exportar el video: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsExporting(false);
    }
  };

  // Helper formatting for seconds to MM:SS
  const formatTime = (sec: number) => {
    const minutes = Math.floor(sec / 60);
    const seconds = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 10);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms}`;
  };

  // Find currently selected element in list
  const selectedVideoClip = videoClips.find(c => c.id === timeline.selectedId && timeline.selectedType === 'video');
  const selectedAudioClip = audioClips.find(c => c.id === timeline.selectedId && timeline.selectedType === 'audio');
  const selectedTextOverlay = textOverlays.find(o => o.id === timeline.selectedId && timeline.selectedType === 'text');

  return (
    <div className="app-container">
      {/* Header Panel */}
      <header className="app-header">
        <div className="logo-area">
          <div className="logo-icon">🎬</div>
          <span>VeloEdit</span>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button className="btn btn-secondary" onClick={saveProject} title="Guardar Proyecto en JSON">
            Guardar Proyecto
          </button>
          <button className="btn btn-secondary" onClick={() => fileProjectInputRef.current?.click()} title="Cargar Proyecto desde JSON">
            Cargar Proyecto
          </button>
          <input 
            type="file" 
            ref={fileProjectInputRef} 
            style={{ display: 'none' }} 
            accept=".json"
            onChange={loadProject}
          />
          <button className="btn btn-secondary" onClick={clearTimeline}>
            <Undo size={16} /> Reiniciar Editor
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleExport}
            disabled={videoClips.length === 0}
          >
            <Download size={16} /> Exportar Video
          </button>
        </div>
      </header>

      {/* Main Panel */}
      <main className="app-main">
        {/* Resource Sidebar */}
        <section className="media-panel">
          <div className="tabs-header">
            <button className={`tab-button ${activeTab === 'media' ? 'active' : ''}`} onClick={() => setActiveTab('media')}>
              Multimedia
            </button>
            <button className={`tab-button ${activeTab === 'effects' ? 'active' : ''}`} onClick={() => setActiveTab('effects')}>
              Efectos
            </button>
            <button className={`tab-button ${activeTab === 'transitions' ? 'active' : ''}`} onClick={() => setActiveTab('transitions')}>
              Transiciones
            </button>
          </div>

          <div className="tab-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
            {activeTab === 'media' && (
              <>
                <div className="panel-header" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)' }}>
                  <h2 className="panel-title" style={{ fontSize: '0.9rem' }}>Archivos Locales</h2>
                  <button className="btn btn-secondary btn-icon" onClick={() => fileInputRef.current?.click()} style={{ width: '28px', height: '28px' }}>
                    <Plus size={16} />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{ display: 'none' }} 
                    multiple 
                    accept="video/*,audio/*"
                    onChange={handleFileChange}
                  />
                </div>

                {assets.length === 0 ? (
                  <div 
                    className={`drag-drop-zone ${draggingAsset ? 'dragging' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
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
                    {assets.map(asset => (
                      <div key={asset.id} className="asset-item" style={{ opacity: asset.element ? 1 : 0.75 }}>
                        <div className="asset-preview-thumb">
                          {asset.type === 'video' ? <Film size={20} /> : <Music size={20} />}
                        </div>
                        <div className="asset-info">
                          <div className="asset-name" title={asset.name}>{asset.name}</div>
                          <div className="asset-meta" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {asset.type.toUpperCase()} • {asset.duration.toFixed(1)}s
                            {!asset.element && (
                              <span style={{ fontSize: '0.65rem', color: '#ff4a4a', background: 'rgba(255, 74, 74, 0.15)', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                                Desconectado
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="asset-actions">
                          <button 
                            className="btn btn-secondary btn-icon" 
                            style={{ width: '28px', height: '28px' }}
                            title={asset.element ? "Añadir a Línea de Tiempo" : "Sube el archivo para volver a conectar"}
                            onClick={() => asset.type === 'video' ? addVideoClip(asset.id) : addAudioClip(asset.id)}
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
                  <div className="effect-card" onClick={() => selectedVideoClip && updateVideoClip(selectedVideoClip.id, { filters: { brightness: 1, contrast: 1, saturation: 1, grayscale: 0, sepia: 0, invert: 0, blur: 0 }})}>
                    <div className="effect-thumb bg-normal">N</div>
                    <span>Normal (Reset)</span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="effect-card" onClick={() => {
                    if (selectedVideoClip) {
                      updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, grayscale: 1 }});
                      setExpandedEffect(expandedEffect === 'bw' ? null : 'bw');
                    }
                  }}>
                    <div className="effect-thumb bg-bw">B&W</div>
                    <span>Blanco & Negro</span>
                  </div>
                  {expandedEffect === 'bw' && selectedVideoClip && (
                    <input type="range" min="0" max="1" step="0.05" value={selectedVideoClip.filters.grayscale} className="slider-custom" onChange={e => updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, grayscale: parseFloat(e.target.value) }})} />
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="effect-card" onClick={() => {
                    if (selectedVideoClip) {
                      updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, sepia: 1 }});
                      setExpandedEffect(expandedEffect === 'vintage' ? null : 'vintage');
                    }
                  }}>
                    <div className="effect-thumb bg-vintage">V</div>
                    <span>Vintage</span>
                  </div>
                  {expandedEffect === 'vintage' && selectedVideoClip && (
                    <input type="range" min="0" max="1" step="0.05" value={selectedVideoClip.filters.sepia} className="slider-custom" onChange={e => updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, sepia: parseFloat(e.target.value) }})} />
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="effect-card" onClick={() => {
                    if (selectedVideoClip) {
                      updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, invert: 1 }});
                      setExpandedEffect(expandedEffect === 'invert' ? null : 'invert');
                    }
                  }}>
                    <div className="effect-thumb bg-invert">I</div>
                    <span>Invertido</span>
                  </div>
                  {expandedEffect === 'invert' && selectedVideoClip && (
                    <input type="range" min="0" max="1" step="0.05" value={selectedVideoClip.filters.invert} className="slider-custom" onChange={e => updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, invert: parseFloat(e.target.value) }})} />
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="effect-card" onClick={() => {
                    if (selectedVideoClip) {
                      updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, blur: 5 }});
                      setExpandedEffect(expandedEffect === 'blur' ? null : 'blur');
                    }
                  }}>
                    <div className="effect-thumb bg-blur">B</div>
                    <span>Desenfoque</span>
                  </div>
                  {expandedEffect === 'blur' && selectedVideoClip && (
                    <input type="range" min="0" max="20" step="1" value={selectedVideoClip.filters.blur} className="slider-custom" onChange={e => updateVideoClip(selectedVideoClip.id, { filters: { ...selectedVideoClip.filters, blur: parseInt(e.target.value) }})} />
                  )}
                </div>
              </div>
            )}
            
            {activeTab === 'transitions' && (
              <div className="library-list">
                <div className="transition-card" onClick={() => selectedVideoClip && updateVideoClip(selectedVideoClip.id, { transition: { type: 'none', duration: 0 }})}>
                  Ninguna
                </div>
                <div className="transition-card" onClick={() => selectedVideoClip && updateVideoClip(selectedVideoClip.id, { transition: { type: 'fade-black', duration: 1.0 }})}>
                  Fundido a Negro
                </div>
                <div className="transition-card" onClick={() => selectedVideoClip && updateVideoClip(selectedVideoClip.id, { transition: { type: 'crossfade', duration: 1.0 }})}>
                  Desvanecimiento Cruzado
                </div>
                <div className="transition-card" onClick={() => selectedVideoClip && updateVideoClip(selectedVideoClip.id, { transition: { type: 'slide-left', duration: 1.0 }})}>
                  Desplazamiento Izquierda
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Video Monitor Preview */}
        <section className="preview-panel">
          <div className="preview-canvas-container">
            <canvas ref={canvasRef} width={1280} height={720} className="preview-canvas" />
          </div>
          <div className="preview-controls">
            <div className="preview-controls-row">
              <div className="time-readout">
                {formatTime(timeline.currentTime)} / {formatTime(timeline.duration)}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  className="btn btn-secondary btn-icon" 
                  onClick={() => seek(0)}
                  title="Volver al inicio"
                >
                  <SkipBack size={16} />
                </button>
                <button 
                  className="btn btn-primary btn-icon" 
                  onClick={togglePlay}
                  title={timeline.isPlaying ? "Pausar" : "Reproducir"}
                >
                  {timeline.isPlaying ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button 
                  className="btn btn-secondary btn-icon"
                  onClick={addTextOverlay}
                  title="Añadir Texto"
                >
                  <Type size={16} />
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Volume2 size={16} style={{ color: 'var(--text-muted)' }} />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>GPU Accel</span>
              </div>
            </div>
          </div>
        </section>

        {/* Inspector Panel */}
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
                  onChange={(e) => updateVideoClip(selectedVideoClip.id, { volume: parseFloat(e.target.value) })}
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
                  onChange={(e) => updateVideoClip(selectedVideoClip.id, { 
                    filters: { ...selectedVideoClip.filters, brightness: parseFloat(e.target.value) } 
                  })}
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
                  onChange={(e) => updateVideoClip(selectedVideoClip.id, { 
                    filters: { ...selectedVideoClip.filters, contrast: parseFloat(e.target.value) } 
                  })}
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
                  onChange={(e) => updateVideoClip(selectedVideoClip.id, { 
                    filters: { ...selectedVideoClip.filters, blur: parseInt(e.target.value) } 
                  })}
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
                    onChange={(e) => updateVideoClip(selectedVideoClip.id, { 
                      transition: { ...selectedVideoClip.transition, duration: parseFloat(e.target.value) } 
                    })}
                  />
                </div>
              )}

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
                  onChange={(e) => updateAudioClip(selectedAudioClip.id, { volume: parseFloat(e.target.value) })}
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
                  onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { 
                    style: { ...selectedTextOverlay.style, fontSize: parseInt(e.target.value) } 
                  })}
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
                  onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { y: parseInt(e.target.value) })}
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
                  onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { x: parseInt(e.target.value) })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                <div className="property-group">
                  <div className="property-label"><span>Color Relleno</span></div>
                  <input 
                    type="color" 
                    value={selectedTextOverlay.style.color}
                    style={{ width: '100%', height: '36px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                    onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { 
                      style: { ...selectedTextOverlay.style, color: e.target.value } 
                    })}
                  />
                </div>
                <div className="property-group">
                  <div className="property-label"><span>Borde</span></div>
                  <input 
                    type="color" 
                    value={selectedTextOverlay.style.strokeColor}
                    style={{ width: '100%', height: '36px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                    onChange={(e) => updateTextOverlay(selectedTextOverlay.id, { 
                      style: { ...selectedTextOverlay.style, strokeColor: e.target.value } 
                    })}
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
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-dim)' }}>
              <Sliders size={40} style={{ marginBottom: '16px' }} />
              <p style={{ textAlign: 'center', fontSize: '0.85rem' }}>
                Selecciona un clip en la línea de tiempo para ver sus propiedades
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Timeline Panel */}
      <footer className="timeline-panel">
        <div className="timeline-toolbar">
          <div className="timeline-tools">
            <button 
              className={`btn btn-secondary btn-icon ${isSnappingEnabled ? 'active' : ''}`}
              style={{ width: '32px', height: '32px', background: isSnappingEnabled ? 'rgba(74, 158, 255, 0.2)' : '' }}
              title="Activar/Desactivar Imán (Snapping)"
              onClick={() => setIsSnappingEnabled(!isSnappingEnabled)}
            >
              <Magnet size={14} style={{ color: isSnappingEnabled ? 'var(--color-primary)' : 'inherit' }} />
            </button>
            <button 
              className="btn btn-secondary btn-icon"
              style={{ width: '32px', height: '32px' }}
              title="Cortar en playhead"
              disabled={!selectedVideoClip || timeline.currentTime <= selectedVideoClip.startInTimeline || timeline.currentTime >= selectedVideoClip.startInTimeline + selectedVideoClip.duration}
              onClick={() => selectedVideoClip && splitVideoClip(selectedVideoClip.id, timeline.currentTime)}
            >
              <Scissors size={14} />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Zoom</span>
            <input 
              type="range" 
              min="15" 
              max="300" 
              value={timeline.zoom}
              className="slider-custom"
              style={{ width: '120px' }}
              onChange={(e) => setZoom(parseInt(e.target.value))}
            />
          </div>
        </div>

        {/* Scrollable Timeline Area */}
        <div 
          className="timeline-workspace"
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              setZoom(timeline.zoom - e.deltaY * 0.1);
            }
          }}
          onClick={(e) => {
            if (contextMenu) setContextMenu(null);
            // Seek if clicked on ruler/grid, but check if we're not clicking a clip
            const target = e.target as HTMLElement;
            if (target.classList.contains('timeline-track') || target.classList.contains('track-content') || target.classList.contains('timeline-ruler') || target.classList.contains('ruler-tick')) {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left + e.currentTarget.scrollLeft - 80; // 80px label offset
              seek(Math.max(0, clickX / timeline.zoom));
            }
          }}
        >
          {/* Ruler */}
          <div 
            className="timeline-ruler" 
            style={{ width: `${timeline.duration * timeline.zoom + 80}px`, cursor: 'ew-resize' }}
            onMouseDown={(e) => {
              setIsScrubbing(true);
              const rect = e.currentTarget.parentElement!.getBoundingClientRect();
              const clickX = e.clientX - rect.left + e.currentTarget.parentElement!.scrollLeft - 80;
              seek(Math.max(0, clickX / timeline.zoom));
            }}
            onMouseMove={(e) => {
              if (isScrubbing) {
                const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                const clickX = e.clientX - rect.left + e.currentTarget.parentElement!.scrollLeft - 80;
                seek(Math.max(0, clickX / timeline.zoom));
              }
            }}
            onMouseUp={() => setIsScrubbing(false)}
            onMouseLeave={() => setIsScrubbing(false)}
          >
            <div style={{ width: '80px', height: '100%', position: 'absolute', background: 'rgba(0,0,0,0.5)', zIndex: 5 }} />
            {Array.from({ length: Math.ceil(timeline.duration) }).map((_, idx) => (
              <div 
                key={idx} 
                className="ruler-tick" 
                style={{ left: `${idx * timeline.zoom + 80}px` }}
              >
                {idx}s
              </div>
            ))}
          </div>

          <div className="timeline-tracks" style={{ width: `${timeline.duration * timeline.zoom + 80}px` }}>
            {/* Playhead */}
            <div 
              className="playhead" 
              style={{ left: `${timeline.currentTime * timeline.zoom + 80}px` }}
            >
              <div className="playhead-handle" />
            </div>

            {/* Snap Line */}
            {snapLine !== null && (
              <div 
                style={{
                  position: 'absolute',
                  left: `${snapLine * timeline.zoom + 80}px`,
                  top: 0,
                  bottom: 0,
                  width: '2px',
                  backgroundColor: 'var(--color-primary)',
                  zIndex: 20,
                  pointerEvents: 'none',
                  boxShadow: '0 0 8px var(--color-primary)'
                }}
              />
            )}

            {/* Track 1: Video */}
            <div className="timeline-track">
              <div className="track-label">Video</div>
              <div className="track-content">
                {videoClips.map(clip => (
                  <div
                    key={clip.id}
                    className={`timeline-clip ${timeline.selectedId === clip.id ? 'selected' : ''}`}
                    style={{
                      left: `${clip.startInTimeline * timeline.zoom}px`,
                      width: `${clip.duration * timeline.zoom}px`
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectElement(clip.id, 'video');
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setContextMenu({ x: e.clientX, y: e.clientY, id: clip.id, type: 'video' });
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      selectElement(clip.id, 'video');
                      const rect = e.currentTarget.getBoundingClientRect();
                      const isLeftHandle = e.clientX - rect.left < 8;
                      const isRightHandle = rect.right - e.clientX < 8;
                      
                      setDragState({
                        id: clip.id,
                        type: 'video',
                        initialMouseX: e.clientX,
                        initialStart: clip.startInTimeline,
                        mode: isLeftHandle ? 'trim-start' : isRightHandle ? 'trim-end' : 'move',
                        initialDuration: clip.duration,
                        initialMediaStart: clip.startInMedia
                      });
                    }}
                  >
                    <div className="clip-handle clip-handle-left" />
                    <span className="clip-title truncate">{clip.name}</span>
                    <div className="clip-handle clip-handle-right" />
                  </div>
                ))}
              </div>
            </div>

            {/* Track 2: Audio */}
            <div className="timeline-track">
              <div className="track-label">Audio</div>
              <div className="track-content">
                {audioClips.map(clip => (
                  <div
                    key={clip.id}
                    className={`timeline-clip timeline-clip-audio ${timeline.selectedId === clip.id ? 'selected' : ''}`}
                    style={{
                      left: `${clip.startInTimeline * timeline.zoom}px`,
                      width: `${clip.duration * timeline.zoom}px`
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectElement(clip.id, 'audio');
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setContextMenu({ x: e.clientX, y: e.clientY, id: clip.id, type: 'audio' });
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      selectElement(clip.id, 'audio');
                      const rect = e.currentTarget.getBoundingClientRect();
                      const isLeftHandle = e.clientX - rect.left < 8;
                      const isRightHandle = rect.right - e.clientX < 8;
                      
                      setDragState({
                        id: clip.id,
                        type: 'audio',
                        initialMouseX: e.clientX,
                        initialStart: clip.startInTimeline,
                        mode: isLeftHandle ? 'trim-start' : isRightHandle ? 'trim-end' : 'move',
                        initialDuration: clip.duration,
                        initialMediaStart: clip.startInMedia
                      });
                    }}
                  >
                    <div className="clip-handle clip-handle-left" />
                    <span className="clip-title truncate">{clip.name}</span>
                    <div className="clip-handle clip-handle-right" />
                  </div>
                ))}
              </div>
            </div>

            {/* Track 3: Text */}
            <div className="timeline-track">
              <div className="track-label">Texto</div>
              <div className="track-content">
                {textOverlays.map(overlay => (
                  <div
                    key={overlay.id}
                    className={`timeline-clip timeline-clip-text ${timeline.selectedId === overlay.id ? 'selected' : ''}`}
                    style={{
                      left: `${overlay.startInTimeline * timeline.zoom}px`,
                      width: `${overlay.duration * timeline.zoom}px`
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectElement(overlay.id, 'text');
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setContextMenu({ x: e.clientX, y: e.clientY, id: overlay.id, type: 'text' });
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      selectElement(overlay.id, 'text');
                      const rect = e.currentTarget.getBoundingClientRect();
                      const isLeftHandle = e.clientX - rect.left < 8;
                      const isRightHandle = rect.right - e.clientX < 8;

                      setDragState({
                        id: overlay.id,
                        type: 'text',
                        initialMouseX: e.clientX,
                        initialStart: overlay.startInTimeline,
                        mode: isLeftHandle ? 'trim-start' : isRightHandle ? 'trim-end' : 'move',
                        initialDuration: overlay.duration,
                        initialMediaStart: 0
                      });
                    }}
                  >
                    <div className="clip-handle clip-handle-left" />
                    <span className="clip-title truncate">{overlay.text}</span>
                    <div className="clip-handle clip-handle-right" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Export Loader Overlay */}
      {isExporting && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel">
            <h3 className="modal-header">Exportando Video</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <Loader2 size={24} className="pulse-active" style={{ color: 'var(--color-primary)', animation: 'spin 1.5s linear infinite' }} />
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '8px' }}>
                  Renderizando composición localmente al {exportProgress}%
                </p>
                <div style={{ background: 'rgba(255,255,255,0.1)', height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
                  <div 
                    style={{ 
                      width: `${exportProgress}%`, 
                      background: 'var(--gradient-glow)', 
                      height: '100%', 
                      transition: 'width 0.2s ease-out' 
                    }} 
                  />
                </div>
              </div>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textAlign: 'center' }}>
              Por favor, mantén esta ventana activa para asegurar una tasa de frames uniforme.
            </p>
          </div>
        </div>
      )}

      {/* Spinner keyframes inject */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      {/* Context Menu */}
      {contextMenu && (
        <div 
          className="context-menu" 
          style={{ 
            position: 'absolute', 
            top: contextMenu.y, 
            left: contextMenu.x, 
            zIndex: 1000,
            background: 'var(--panel-bg)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '4px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px'
          }}
        >
          {contextMenu.type === 'video' && (
            <button 
              className="btn btn-secondary" 
              style={{ justifyContent: 'flex-start', padding: '6px 12px', fontSize: '0.85rem' }}
              onClick={() => {
                splitVideoClip(contextMenu.id, timeline.currentTime);
                setContextMenu(null);
              }}
            >
              <Scissors size={14} style={{ marginRight: '8px' }} /> Cortar en Playhead
            </button>
          )}
          <button 
            className="btn btn-secondary" 
            style={{ justifyContent: 'flex-start', padding: '6px 12px', fontSize: '0.85rem' }}
            onClick={() => {
              deleteClip(contextMenu.id, contextMenu.type);
              setContextMenu(null);
            }}
          >
            <Trash2 size={14} style={{ marginRight: '8px', color: '#ff4a4a' }} /> Eliminar
          </button>
        </div>
      )}
    </div>
  );
}
