import { useEffect, useRef, useState } from 'react';
import { Magnet, Scissors } from 'lucide-react';
import { MediaAsset, VideoClip, AudioClip, TextOverlay, TimelineState } from '../types/editor';

interface TimelinePanelProps {
  assets: MediaAsset[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  textOverlays: TextOverlay[];
  timeline: TimelineState;
  updateVideoClip: (id: string, updates: Partial<VideoClip>, skipHistory?: boolean) => void;
  updateAudioClip: (id: string, updates: Partial<AudioClip>, skipHistory?: boolean) => void;
  updateTextOverlay: (id: string, updates: Partial<TextOverlay>, skipHistory?: boolean) => void;
  addVideoClip: (assetId: string, options?: number | { startInTimeline?: number; trackIndex?: number }) => void;
  addAudioClip: (assetId: string, options?: { startInTimeline?: number; trackIndex?: number }) => void;
  seek: (time: number) => void;
  setZoom: (zoom: number) => void;
  selectElement: (id: string | null, type: 'video' | 'audio' | 'text' | null) => void;
  splitVideoClip: (clipId: string, time: number) => void;
  onContextMenu: (menu: { x: number; y: number; id: string; type: 'video' | 'audio' | 'text' }) => void;
  captureSnapshot: () => void;
  onAddMarker?: (time: number) => void;
}

interface AudioClipItemProps {
  clip: AudioClip;
  asset: MediaAsset | undefined;
  timelineZoom: number;
  isSelected: boolean;
  onMouseDown: React.MouseEventHandler<HTMLDivElement>;
  onClick: React.MouseEventHandler<HTMLDivElement>;
  onContextMenu: React.MouseEventHandler<HTMLDivElement>;
}

function AudioClipItem({ clip, asset, timelineZoom, isSelected, onMouseDown, onClick, onContextMenu }: AudioClipItemProps) {
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const clipWidthPx = clip.duration * timelineZoom;

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    const waveformData = asset?.waveformData;
    if (!canvas || !waveformData) return;

    canvas.width = Math.max(1, clipWidthPx);
    canvas.height = canvas.offsetHeight || 36;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const barWidth = w / waveformData.length;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';

    for (let i = 0; i < waveformData.length; i++) {
      const barHeight = waveformData[i] * h * 0.9;
      const x = i * barWidth;
      const y = (h - barHeight) / 2;
      ctx.fillRect(x, y, Math.max(1, barWidth - 0.5), barHeight);
    }
  }, [asset?.waveformData, clipWidthPx]);

  return (
    <div
      className={`timeline-clip timeline-clip-audio${isSelected ? ' selected' : ''}`}
      style={{
        left: `${clip.startInTimeline * timelineZoom}px`,
        width: `${clipWidthPx}px`,
      }}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onMouseDown={onMouseDown}
    >
      <canvas
        ref={waveCanvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      <div className="clip-handle clip-handle-left" />
      <span className="clip-title truncate" style={{ position: 'relative', zIndex: 1 }}>{clip.name}</span>
      <div className="clip-handle clip-handle-right" />
    </div>
  );
}

interface VideoClipItemProps {
  clip: VideoClip;
  asset: MediaAsset | undefined;
  timelineZoom: number;
  isSelected: boolean;
  onMouseDown: React.MouseEventHandler<HTMLDivElement>;
  onClick: React.MouseEventHandler<HTMLDivElement>;
  onContextMenu: React.MouseEventHandler<HTMLDivElement>;
}

function VideoClipItem({ clip, asset, timelineZoom, isSelected, onMouseDown, onClick, onContextMenu }: VideoClipItemProps) {
  const thumbnails = asset?.thumbnails ?? [];
  const clipWidthPx = clip.duration * timelineZoom;

  const thumbW = 80;
  const visibleCount = Math.max(1, Math.floor(clipWidthPx / thumbW));
  const displayThumbs = thumbnails.slice(0, Math.min(visibleCount, thumbnails.length));

  return (
    <div
      className={`timeline-clip${isSelected ? ' selected' : ''}`}
      style={{
        left: `${clip.startInTimeline * timelineZoom}px`,
        width: `${clipWidthPx}px`,
        overflow: 'hidden',
      }}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onMouseDown={onMouseDown}
    >
      {displayThumbs.map((src, i) => src && (
        <img
          key={i}
          src={src}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: i * thumbW,
            width: thumbW,
            height: '100%',
            objectFit: 'cover',
            opacity: 0.4,
            pointerEvents: 'none',
          }}
          alt=""
        />
      ))}
      <div className="clip-handle clip-handle-left" />
      <span className="clip-title truncate" style={{ position: 'relative', zIndex: 1 }}>{clip.name}</span>
      <div className="clip-handle clip-handle-right" />
    </div>
  );
}

export default function TimelinePanel({
  assets,
  videoClips,
  audioClips,
  textOverlays,
  timeline,
  updateVideoClip,
  updateAudioClip,
  updateTextOverlay,
  addVideoClip,
  addAudioClip,
  seek,
  setZoom,
  selectElement,
  splitVideoClip,
  onContextMenu,
  captureSnapshot,
  onAddMarker: _onAddMarker,
}: TimelinePanelProps) {
  const [dragState, setDragState] = useState<{
    id: string;
    type: 'video' | 'audio' | 'text';
    initialMouseX: number;
    initialStart: number;
    mode: 'move' | 'trim-start' | 'trim-end';
    initialDuration: number;
    initialMediaStart: number;
    initialTrackIndex: number;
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

      const hoveredTrack = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('.timeline-track') as HTMLElement | null;
      const hoveredTrackType = hoveredTrack?.dataset.trackType as 'video' | 'audio' | 'text' | undefined;
      const hoveredTrackIndex = hoveredTrack?.dataset.trackIndex ? Number(hoveredTrack.dataset.trackIndex) : dragState.initialTrackIndex;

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
          updateVideoClip(dragState.id, {
            startInTimeline: Math.max(0, newStart),
            trackIndex: hoveredTrackType === 'video' ? hoveredTrackIndex : dragState.initialTrackIndex,
          }, true);
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, {
            startInTimeline: Math.max(0, newStart),
            trackIndex: hoveredTrackType === 'audio' ? hoveredTrackIndex : dragState.initialTrackIndex,
          }, true);
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, {
            startInTimeline: Math.max(0, newStart),
            trackIndex: hoveredTrackType === 'text' ? hoveredTrackIndex : dragState.initialTrackIndex,
          }, true);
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
          updateVideoClip(dragState.id, { duration: newDuration }, true);
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, { duration: newDuration }, true);
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, { duration: newDuration }, true);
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
          }, true);
        } else if (dragState.type === 'audio') {
          updateAudioClip(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration,
            startInMedia: newMediaStart,
          }, true);
        } else if (dragState.type === 'text') {
          updateTextOverlay(dragState.id, {
            startInTimeline: newStart,
            duration: newDuration,
          }, true);
        }
      }
    };

    const handleMouseUp = () => {
      if (dragState) captureSnapshot();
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
    captureSnapshot,
  ]);

  const videoTrackCount = Math.max(1, ...videoClips.map(c => (c.trackIndex ?? 0) + 1)) + 1;
  const audioTrackCount = Math.max(1, ...audioClips.map(c => (c.trackIndex ?? 0) + 1)) + 1;
  const textTrackCount = Math.max(1, ...textOverlays.map(c => (c.trackIndex ?? 0) + 1)) + 1;

  const getDropPosition = (e: React.DragEvent<HTMLDivElement>) => {
    const workspace = e.currentTarget;
    const rect = workspace.getBoundingClientRect();
    const x = e.clientX - rect.left + workspace.scrollLeft - 80;
    const time = Math.max(0, x / timeline.zoom);
    const track = (e.target as HTMLElement).closest('.timeline-track') as HTMLElement | null;
    return {
      time,
      trackType: track?.dataset.trackType as 'video' | 'audio' | 'text' | undefined,
      trackIndex: track?.dataset.trackIndex ? Number(track.dataset.trackIndex) : 0,
    };
  };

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
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-veloedit-asset')) e.preventDefault();
        }}
        onDrop={(e) => {
          const rawAsset = e.dataTransfer.getData('application/x-veloedit-asset');
          if (!rawAsset) return;
          e.preventDefault();
          const asset = JSON.parse(rawAsset) as { id: string; type: MediaAsset['type'] };
          const drop = getDropPosition(e);
          if ((asset.type === 'video' || asset.type === 'image') && (!drop.trackType || drop.trackType === 'video')) {
            addVideoClip(asset.id, { startInTimeline: drop.time, trackIndex: drop.trackIndex });
          } else if (asset.type === 'audio' && (!drop.trackType || drop.trackType === 'audio')) {
            addAudioClip(asset.id, { startInTimeline: drop.time, trackIndex: drop.trackIndex });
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

          {/* Video Tracks — one row per trackIndex, plus one empty row for new overlays */}
          {Array.from({ length: videoTrackCount }).map((_, trackIdx) => (
            <div key={`video-track-${trackIdx}`} className="timeline-track" data-track-type="video" data-track-index={trackIdx}>
              <div className="track-label">{trackIdx === 0 ? 'Video' : `Overlay ${trackIdx}`}</div>
              <div className="track-content">
                {videoClips.filter(c => (c.trackIndex ?? 0) === trackIdx).map((clip) => (
                  <VideoClipItem
                    key={clip.id}
                    clip={clip}
                    asset={assets.find(a => a.id === clip.assetId)}
                    timelineZoom={timeline.zoom}
                    isSelected={timeline.selectedId === clip.id}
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
                        initialTrackIndex: clip.trackIndex ?? 0,
                      });
                    }}
                  />
                ))}
              </div>
            </div>
          ))}

          {/* Audio Tracks */}
          {Array.from({ length: audioTrackCount }).map((_, trackIdx) => (
          <div key={`audio-track-${trackIdx}`} className="timeline-track" data-track-type="audio" data-track-index={trackIdx}>
            <div className="track-label">{trackIdx === 0 ? 'Audio' : `Audio ${trackIdx + 1}`}</div>
            <div className="track-content">
              {audioClips.filter(c => (c.trackIndex ?? 0) === trackIdx).map((clip) => (
                <AudioClipItem
                  key={clip.id}
                  clip={clip}
                  asset={assets.find(a => a.id === clip.assetId)}
                  timelineZoom={timeline.zoom}
                  isSelected={timeline.selectedId === clip.id}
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
                      initialTrackIndex: clip.trackIndex ?? 0,
                    });
                  }}
                />
              ))}
            </div>
          </div>
          ))}

          {/* Text Tracks */}
          {Array.from({ length: textTrackCount }).map((_, trackIdx) => (
          <div key={`text-track-${trackIdx}`} className="timeline-track" data-track-type="text" data-track-index={trackIdx}>
            <div className="track-label">{trackIdx === 0 ? 'Texto' : `Texto ${trackIdx + 1}`}</div>
            <div className="track-content">
              {textOverlays.filter(c => (c.trackIndex ?? 0) === trackIdx).map((overlay) => (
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
                      initialTrackIndex: overlay.trackIndex ?? 0,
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
          ))}
        </div>
      </div>
    </footer>
  );
}
