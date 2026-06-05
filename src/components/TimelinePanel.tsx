import { useEffect, useState } from 'react';
import { Magnet, Scissors } from 'lucide-react';
import { VideoClip, AudioClip, TextOverlay, TimelineState } from '../types/editor';

interface TimelinePanelProps {
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  textOverlays: TextOverlay[];
  timeline: TimelineState;
  updateVideoClip: (id: string, updates: Partial<VideoClip>) => void;
  updateAudioClip: (id: string, updates: Partial<AudioClip>) => void;
  updateTextOverlay: (id: string, updates: Partial<TextOverlay>) => void;
  seek: (time: number) => void;
  setZoom: (zoom: number) => void;
  selectElement: (id: string | null, type: 'video' | 'audio' | 'text' | null) => void;
  splitVideoClip: (clipId: string, time: number) => void;
  deleteClip: (id: string, type: 'video' | 'audio' | 'text') => void;
  onContextMenu: (menu: { x: number; y: number; id: string; type: 'video' | 'audio' | 'text' }) => void;
  onAddMarker?: (time: number) => void;
}

export default function TimelinePanel({
  videoClips,
  audioClips,
  textOverlays,
  timeline,
  updateVideoClip,
  updateAudioClip,
  updateTextOverlay,
  seek,
  setZoom,
  selectElement,
  splitVideoClip,
  onContextMenu,
}: TimelinePanelProps) {
  const [dragState, setDragState] = useState<{
    id: string;
    type: 'video' | 'audio' | 'text';
    initialMouseX: number;
    initialStart: number;
    mode: 'move' | 'trim-start' | 'trim-end';
    initialDuration: number;
    initialMediaStart: number;
  } | null>(null);

  const [snapLine, setSnapLine] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isSnappingEnabled, setIsSnappingEnabled] = useState(true);

  const selectedVideoClip = videoClips.find(
    (c) => c.id === timeline.selectedId && timeline.selectedType === 'video'
  );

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
        videoClips.forEach((c) => {
          if (c.id !== dragState.id) {
            points.push(c.startInTimeline, c.startInTimeline + c.duration);
          }
        });
        audioClips.forEach((c) => {
          if (c.id !== dragState.id) {
            points.push(c.startInTimeline, c.startInTimeline + c.duration);
          }
        });
        textOverlays.forEach((c) => {
          if (c.id !== dragState.id) {
            points.push(c.startInTimeline, c.startInTimeline + c.duration);
          }
        });
        return points;
      };

      if (dragState.mode === 'move') {
        newStart = Math.max(0, dragState.initialStart + deltaTime);

        if (isSnappingEnabled) {
          const snapPoints = getSnapPoints();
          let closestDist = 0.5;
          snapPoints.forEach((p) => {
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

          snapPoints.forEach((p) => {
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
          snapPoints.forEach((p) => {
            if (
              Math.abs(newStart - p) < closestDist &&
              p <= dragState.initialStart + dragState.initialDuration - 0.2
            ) {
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
            startInMedia: newMediaStart,
          });
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration,
            startInMedia: newMediaStart,
          });
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration,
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
  }, [
    dragState,
    timeline.zoom,
    isSnappingEnabled,
    videoClips,
    audioClips,
    textOverlays,
    timeline.currentTime,
    updateVideoClip,
    updateAudioClip,
    updateTextOverlay,
  ]);

  return (
    <footer className="timeline-panel">
      <div className="timeline-toolbar">
        <div className="timeline-tools">
          <button
            className={`btn btn-secondary btn-icon ${isSnappingEnabled ? 'active' : ''}`}
            style={{
              width: '32px',
              height: '32px',
              background: isSnappingEnabled ? 'rgba(74, 158, 255, 0.2)' : '',
            }}
            title="Activar/Desactivar Imán (Snapping)"
            onClick={() => setIsSnappingEnabled(!isSnappingEnabled)}
          >
            <Magnet size={14} style={{ color: isSnappingEnabled ? 'var(--color-primary)' : 'inherit' }} />
          </button>
          <button
            className="btn btn-secondary btn-icon"
            style={{ width: '32px', height: '32px' }}
            title="Cortar en playhead"
            disabled={
              !selectedVideoClip ||
              timeline.currentTime <= selectedVideoClip.startInTimeline ||
              timeline.currentTime >= selectedVideoClip.startInTimeline + selectedVideoClip.duration
            }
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
          const target = e.target as HTMLElement;
          if (
            target.classList.contains('timeline-track') ||
            target.classList.contains('track-content') ||
            target.classList.contains('timeline-ruler') ||
            target.classList.contains('ruler-tick')
          ) {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickX = e.clientX - rect.left + e.currentTarget.scrollLeft - 80;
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
            const clickX =
              e.clientX - rect.left + e.currentTarget.parentElement!.scrollLeft - 80;
            seek(Math.max(0, clickX / timeline.zoom));
          }}
          onMouseMove={(e) => {
            if (isScrubbing) {
              const rect = e.currentTarget.parentElement!.getBoundingClientRect();
              const clickX =
                e.clientX - rect.left + e.currentTarget.parentElement!.scrollLeft - 80;
              seek(Math.max(0, clickX / timeline.zoom));
            }
          }}
          onMouseUp={() => setIsScrubbing(false)}
          onMouseLeave={() => setIsScrubbing(false)}
        >
          <div
            style={{
              width: '80px',
              height: '100%',
              position: 'absolute',
              background: 'rgba(0,0,0,0.5)',
              zIndex: 5,
            }}
          />
          {Array.from({ length: Math.ceil(timeline.duration) }).map((_, idx) => (
            <div
              key={idx}
              className="ruler-tick"
              style={{ left: `${idx * timeline.zoom + 80}px` }}
            >
              {idx}s
            </div>
          ))}
          {/* Marcadores en el ruler */}
          {(timeline.markers ?? []).map(marker => (
            <div
              key={marker.id}
              onClick={() => seek(marker.time)}
              title={marker.label ?? `Marcador en ${marker.time.toFixed(1)}s`}
              style={{
                position: 'absolute',
                left: marker.time * timeline.zoom + 80,
                top: 0,
                bottom: 0,
                zIndex: 15,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'flex-end',
                paddingBottom: '2px',
              }}
            >
              <div style={{
                width: 0,
                height: 0,
                borderLeft: '5px solid transparent',
                borderRight: '5px solid transparent',
                borderTop: `8px solid ${marker.color ?? 'var(--color-accent)'}`,
                filter: 'drop-shadow(0 0 4px var(--color-accent))'
              }} />
            </div>
          ))}
        </div>

        <div
          className="timeline-tracks"
          style={{ width: `${timeline.duration * timeline.zoom + 80}px` }}
        >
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
                boxShadow: '0 0 8px var(--color-primary)',
              }}
            />
          )}

          {/* Track 1: Video */}
          <div className="timeline-track">
            <div className="track-label">Video</div>
            <div className="track-content">
              {videoClips.map((clip) => (
                <div
                  key={clip.id}
                  className={`timeline-clip ${timeline.selectedId === clip.id ? 'selected' : ''}`}
                  style={{
                    left: `${clip.startInTimeline * timeline.zoom}px`,
                    width: `${clip.duration * timeline.zoom}px`,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectElement(clip.id, 'video');
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onContextMenu({ x: e.clientX, y: e.clientY, id: clip.id, type: 'video' });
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
                      initialMediaStart: clip.startInMedia,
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
              {audioClips.map((clip) => (
                <div
                  key={clip.id}
                  className={`timeline-clip timeline-clip-audio ${
                    timeline.selectedId === clip.id ? 'selected' : ''
                  }`}
                  style={{
                    left: `${clip.startInTimeline * timeline.zoom}px`,
                    width: `${clip.duration * timeline.zoom}px`,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectElement(clip.id, 'audio');
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onContextMenu({ x: e.clientX, y: e.clientY, id: clip.id, type: 'audio' });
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
                      initialMediaStart: clip.startInMedia,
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
              {textOverlays.map((overlay) => (
                <div
                  key={overlay.id}
                  className={`timeline-clip timeline-clip-text ${
                    timeline.selectedId === overlay.id ? 'selected' : ''
                  }`}
                  style={{
                    left: `${overlay.startInTimeline * timeline.zoom}px`,
                    width: `${overlay.duration * timeline.zoom}px`,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectElement(overlay.id, 'text');
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onContextMenu({ x: e.clientX, y: e.clientY, id: overlay.id, type: 'text' });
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
                      initialMediaStart: 0,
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
  );
}
