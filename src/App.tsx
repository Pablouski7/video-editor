import { ChangeEvent, DragEvent, useRef, useEffect, useState } from 'react';
import { Play, Pause, SkipBack, Volume2, Type, Download, Undo } from 'lucide-react';

import { useVideoEditor } from './hooks/useVideoEditor';
import { exportVideoProject } from './utils/videoExporter';
import ContextMenu from './components/ContextMenu';
import ExportModal from './components/ExportModal';
import ExportSettingsModal, { ExportSettings } from './components/ExportSettingsModal';
import AssetPreviewModal from './components/AssetPreviewModal';
import InspectorPanel from './components/InspectorPanel';
import MediaSidebar from './components/MediaSidebar';
import TimelinePanel from './components/TimelinePanel';
import { MediaAsset } from './types/editor';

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
    deleteClipRipple,
    togglePlay,
    seek,
    setZoom,
    selectElement,
    clearTimeline,
    addMarker,
    setAssets,
    setVideoClips,
    setAudioClips,
    setTextOverlays,
    setTimeline,
    undo,
    redo,
    captureSnapshot,
  } = useVideoEditor(canvasRef);

  const fileProjectInputRef = useRef<HTMLInputElement | null>(null);
  const [draggingAsset, setDraggingAsset] = useState(false);
  const [activeTab, setActiveTab] = useState<'media' | 'effects' | 'transitions'>('media');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    id: string;
    type: 'video' | 'audio' | 'text';
  } | null>(null);
  const [showExportSettings, setShowExportSettings] = useState(false);
  const [exportAbortController, setExportAbortController] = useState<AbortController | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);

  const saveProject = () => {
    const projectData = {
      version: '1.0',
      timeline: {
        zoom: timeline.zoom,
        duration: timeline.duration,
      },
      assets: assets.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        duration: a.duration,
        width: a.width,
        height: a.height,
      })),
      videoClips,
      audioClips,
      textOverlays,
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

  const loadProject = (e: ChangeEvent<HTMLInputElement>) => {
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

        const loadedAssets = (data.assets || []).map((a: any) => ({
          ...a,
          url: '',
          file: new File([], a.name, { type: a.type === 'video' ? 'video/mp4' : 'audio/mp3' }),
        }));

        setAssets(loadedAssets);
        setVideoClips(data.videoClips || []);
        setAudioClips(data.audioClips || []);
        setTextOverlays(data.textOverlays || []);
        setTimeline((prev) => ({
          ...prev,
          zoom: data.timeline?.zoom || prev.zoom,
          duration: data.timeline?.duration || prev.duration,
          selectedId: null,
          selectedType: null,
          currentTime: 0,
          isPlaying: false,
        }));

        alert('Proyecto cargado. Sube de nuevo tus archivos con los mismos nombres para continuar editándolos.');
      } catch (err) {
        console.error(err);
        alert('Error al cargar el archivo de proyecto.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Keyboard shortcuts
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
      } else if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if (e.code === 'KeyY' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        redo();
      } else if (e.code === 'KeyK') {
        if (timeline.isPlaying) togglePlay();
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        seek(Math.max(0, timeline.currentTime - 1 / 30));
      } else if (e.code === 'KeyL') {
        if (!timeline.isPlaying) togglePlay();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        addMarker(timeline.currentTime);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, deleteClip, splitVideoClip, addMarker, timeline.selectedId, timeline.selectedType, timeline.currentTime, timeline.isPlaying, undo, redo, seek]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      for (let i = 0; i < e.target.files.length; i++) {
        await addAsset(e.target.files[i]);
      }
    }
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setDraggingAsset(true);
  };

  const handleDragLeave = () => {
    setDraggingAsset(false);
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    setDraggingAsset(false);
    if (e.dataTransfer.files) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        await addAsset(e.dataTransfer.files[i]);
      }
    }
  };

  const handleExport = () => {
    if (videoClips.length === 0) return;
    setShowExportSettings(true);
  };

  const handleExportConfirm = async (settings: ExportSettings) => {
    if (!canvasRef.current) return;
    setShowExportSettings(false);

    const controller = new AbortController();
    setExportAbortController(controller);

    try {
      setIsExporting(true);
      setExportProgress(0);

      const blob = await exportVideoProject({
        canvas: canvasRef.current,
        duration: timeline.duration,
        clips: videoClips,
        assets,
        textOverlays,
        fps: settings.fps,
        width: settings.width,
        height: settings.height,
        signal: controller.signal,
        onProgress: (prog) => setExportProgress(prog),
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
      if (e instanceof DOMException && e.name === 'AbortError') {
        // Export cancelado — no mostrar error
      } else {
        console.error(e);
        alert('Error al exportar: ' + (e instanceof Error ? e.message : String(e)));
      }
    } finally {
      setIsExporting(false);
      setExportAbortController(null);
    }
  };

  const formatTime = (sec: number) => {
    const minutes = Math.floor(sec / 60);
    const seconds = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 10);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms}`;
  };

  const selectedVideoClip = videoClips.find(
    (c) => c.id === timeline.selectedId && timeline.selectedType === 'video'
  );
  const selectedAudioClip = audioClips.find(
    (c) => c.id === timeline.selectedId && timeline.selectedType === 'audio'
  );
  const selectedTextOverlay = textOverlays.find(
    (o) => o.id === timeline.selectedId && timeline.selectedType === 'text'
  );

  return (
    <div
      className="app-container"
      onClick={() => { if (contextMenu) setContextMenu(null); }}
    >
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
          <button
            className="btn btn-secondary"
            onClick={() => fileProjectInputRef.current?.click()}
            title="Cargar Proyecto desde JSON"
          >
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
        <MediaSidebar
          assets={assets}
          videoClips={videoClips}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          timeline={timeline}
          selectedVideoClip={selectedVideoClip}
          addVideoClip={addVideoClip}
          addAudioClip={addAudioClip}
          deleteAsset={deleteAsset}
          updateVideoClip={updateVideoClip}
          onFileChange={handleFileChange}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          draggingAsset={draggingAsset}
          onPreviewAsset={setPreviewAsset}
        />

        {/* Video Monitor Preview */}
        <section className="preview-panel">
          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', marginBottom: '8px' }}>
            {(['16:9', '9:16', '1:1'] as const).map(ratio => (
              <button
                key={ratio}
                className={`btn btn-secondary ${aspectRatio === ratio ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                onClick={() => setAspectRatio(ratio)}
              >
                {ratio}
              </button>
            ))}
          </div>
          <div
            className="preview-canvas-container"
            style={{
              aspectRatio: aspectRatio === '16:9' ? '16/9' : aspectRatio === '9:16' ? '9/16' : '1/1'
            }}
          >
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
                  title={timeline.isPlaying ? 'Pausar' : 'Reproducir'}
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

        <InspectorPanel
          selectedVideoClip={selectedVideoClip}
          selectedAudioClip={selectedAudioClip}
          selectedTextOverlay={selectedTextOverlay}
          updateVideoClip={updateVideoClip}
          updateAudioClip={updateAudioClip}
          updateTextOverlay={updateTextOverlay}
          deleteClip={deleteClip}
          splitVideoClip={splitVideoClip}
          timeline={timeline}
          captureSnapshot={captureSnapshot}
        />
      </main>

      <TimelinePanel
        assets={assets}
        videoClips={videoClips}
        audioClips={audioClips}
        textOverlays={textOverlays}
        timeline={timeline}
        updateVideoClip={updateVideoClip}
        updateAudioClip={updateAudioClip}
        updateTextOverlay={updateTextOverlay}
        seek={seek}
        setZoom={setZoom}
        selectElement={selectElement}
        splitVideoClip={splitVideoClip}
        deleteClip={deleteClip}
        onContextMenu={setContextMenu}
        captureSnapshot={captureSnapshot}
      />

      <ExportModal isExporting={isExporting} exportProgress={exportProgress}>
        {isExporting && exportAbortController && (
          <button
            className="btn btn-danger"
            onClick={() => exportAbortController.abort()}
          >
            Cancelar exportación
          </button>
        )}
      </ExportModal>

      {showExportSettings && (
        <ExportSettingsModal
          onConfirm={handleExportConfirm}
          onCancel={() => setShowExportSettings(false)}
        />
      )}

      {previewAsset && (
        <AssetPreviewModal
          asset={previewAsset}
          onClose={() => setPreviewAsset(null)}
        />
      )}

      <ContextMenu
        contextMenu={contextMenu}
        timeline={timeline}
        splitVideoClip={splitVideoClip}
        deleteClip={deleteClip}
        deleteClipRipple={deleteClipRipple}
        onClose={() => setContextMenu(null)}
      />
    </div>
  );
}
