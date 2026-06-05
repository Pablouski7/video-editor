import { useState, useEffect, useRef, useCallback } from 'react';
import { MediaAsset, VideoClip, AudioClip, TextOverlay, TimelineState, TimelineMarker, VideoFilters, DEFAULT_TRANSFORM, DEFAULT_TRANSITION, EditorSnapshot } from '../types/editor';
import { audioProcessor } from '../utils/audioProcessor';
import { renderEditorFrame, normalizeTransition } from '../utils/videoProcessor';
import { generateWaveform } from '../utils/waveformGenerator';
import { generateThumbnails } from '../utils/thumbnailGenerator';

const DEFAULT_FILTERS: VideoFilters = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  blur: 0
};

export function useVideoEditor(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [videoClips, setVideoClips] = useState<VideoClip[]>([]);
  const [audioClips, setAudioClips] = useState<AudioClip[]>([]);
  const [textOverlays, setTextOverlays] = useState<TextOverlay[]>([]);

  const [timeline, setTimeline] = useState<TimelineState>({
    currentTime: 0,
    duration: 120,
    isPlaying: false,
    zoom: 60,
    selectedId: null,
    selectedType: null,
    markers: []
  });

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // Undo/Redo: index points to the CURRENT state in history.
  // Undo decrements, redo increments. History is initialized with the empty state on mount.
  const historyRef = useRef<EditorSnapshot[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const MAX_HISTORY = 50;

  // Refs for tracking playback loop
  const requestRef = useRef<number | null>(null);
  const previousTimeRef = useRef<number | null>(null);
  const timelineStateRef = useRef(timeline);

  // Ref-based current time for the RAF loop — avoids React state churn during playback
  const currentTimeRef = useRef(0);
  // Timestamp of last React state sync (throttled to ~12fps for UI updates)
  const lastStateSyncRef = useRef(0);

  // Mirror state into refs so the RAF loop always reads fresh data without stale closures
  const assetsRef = useRef(assets);
  const videoClipsRef = useRef(videoClips);
  const audioClipsRef = useRef(audioClips);
  const textOverlaysRef = useRef(textOverlays);

  useEffect(() => { assetsRef.current = assets; }, [assets]);
  useEffect(() => { videoClipsRef.current = videoClips; }, [videoClips]);
  useEffect(() => { audioClipsRef.current = audioClips; }, [audioClips]);
  useEffect(() => { textOverlaysRef.current = textOverlays; }, [textOverlays]);

  // Initialize history with empty state on mount
  useEffect(() => {
    historyRef.current = [{ videoClips: [], audioClips: [], textOverlays: [] }];
    historyIndexRef.current = 0;
  }, []);

  // Internal: push a snapshot to history (the new "current" state after an action)
  const pushToHistory = useCallback((snap: EditorSnapshot) => {
    historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
    historyRef.current.push(snap);
    if (historyRef.current.length > MAX_HISTORY) {
      historyRef.current.shift();
      // Don't increment — shifting drops oldest, index stays at last position
    } else {
      historyIndexRef.current++;
    }
  }, []);

  // External: capture current state from refs (used by sliders on pointerUp and drag end)
  const captureSnapshot = useCallback(() => {
    pushToHistory({
      videoClips: videoClipsRef.current,
      audioClips: audioClipsRef.current,
      textOverlays: textOverlaysRef.current
    });
  }, [pushToHistory]);

  const undo = useCallback(() => {
    if (historyIndexRef.current <= 0) return; // already at oldest state
    historyIndexRef.current--;
    const snap = historyRef.current[historyIndexRef.current];
    setVideoClips(snap.videoClips);
    setAudioClips(snap.audioClips);
    setTextOverlays(snap.textOverlays);
  }, []);

  const redo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current++;
    const snap = historyRef.current[historyIndexRef.current];
    setVideoClips(snap.videoClips);
    setAudioClips(snap.audioClips);
    setTextOverlays(snap.textOverlays);
  }, []);

  // Keep ref updated to avoid stale closure in loops
  useEffect(() => {
    timelineStateRef.current = timeline;
    currentTimeRef.current = timeline.currentTime;
  }, [timeline]);

  // Recalculate total timeline duration whenever clips change.
  const MIN_TIMELINE_DURATION = 120;
  useEffect(() => {
    let contentEnd = 0;

    videoClips.forEach(clip => {
      contentEnd = Math.max(contentEnd, clip.startInTimeline + clip.duration);
    });
    audioClips.forEach(clip => {
      contentEnd = Math.max(contentEnd, clip.startInTimeline + clip.duration);
    });
    textOverlays.forEach(overlay => {
      contentEnd = Math.max(contentEnd, overlay.startInTimeline + overlay.duration);
    });

    const newDuration = Math.max(MIN_TIMELINE_DURATION, Math.ceil(contentEnd + 30));

    setTimeline(prev => ({
      ...prev,
      duration: newDuration
    }));
  }, [videoClips, audioClips, textOverlays]);

  // Sync media elements (seeking + play/pause) — single source of truth for videoEl.currentTime
  const syncMediaElements = useCallback((time: number, playing: boolean) => {
    const currentAssets = assetsRef.current;
    const currentVideoClips = videoClipsRef.current;
    const currentAudioClips = audioClipsRef.current;

    audioProcessor.init();
    audioProcessor.resume();

    currentAssets.forEach(asset => {
      const el = asset.element;
      if (!el) return;

      if (asset.type === 'image') return; // images have no play/pause

      if (asset.type === 'video') {
        const activeClip = currentVideoClips.find(
          clip => clip.assetId === asset.id && time >= clip.startInTimeline && time < clip.startInTimeline + clip.duration
        );

        if (activeClip) {
          const timeInClip = time - activeClip.startInTimeline;
          const targetMediaTime = activeClip.startInMedia + timeInClip * activeClip.speed;

          audioProcessor.connectElement(activeClip.id, el);
          audioProcessor.setVolume(activeClip.id, activeClip.volume);

          const transition = normalizeTransition(activeClip.transition);
          if (transition.in.duration > 0 && timeInClip <= transition.in.duration) {
            audioProcessor.applyFade(activeClip.id, 'in', transition.in.duration, activeClip.startInTimeline + activeClip.duration, time);
          } else if (transition.out.duration > 0 && timeInClip >= activeClip.duration - transition.out.duration) {
            audioProcessor.applyFade(activeClip.id, 'out', transition.out.duration, activeClip.startInTimeline + activeClip.duration, time);
          }

          const driftThreshold = playing ? 0.5 : 0.05;
          if (!el.seeking && Math.abs(el.currentTime - targetMediaTime) > driftThreshold) {
            el.currentTime = targetMediaTime;
          }

          if (playing) {
            el.playbackRate = activeClip.speed;
            if (el.paused) {
              el.play().catch(() => {});
            }
          } else {
            el.pause();
          }
        } else {
          el.pause();
        }
      } else if (asset.type === 'audio') {
        const activeClip = currentAudioClips.find(
          clip => clip.assetId === asset.id && time >= clip.startInTimeline && time < clip.startInTimeline + clip.duration
        );

        if (activeClip) {
          const timeInClip = time - activeClip.startInTimeline;
          const targetMediaTime = activeClip.startInMedia + timeInClip;

          audioProcessor.connectElement(activeClip.id, el);
          audioProcessor.setVolume(activeClip.id, activeClip.volume);

          const driftThreshold = playing ? 0.5 : 0.05;
          if (!el.seeking && Math.abs(el.currentTime - targetMediaTime) > driftThreshold) {
            el.currentTime = targetMediaTime;
          }

          if (playing) {
            if (el.paused) {
              el.play().catch(() => {});
            }
          } else {
            el.pause();
          }
        } else {
          el.pause();
        }
      }
    });
  }, []);

  // RequestAnimationFrame playback loop.
  const playLoop = useCallback((timestamp: number) => {
    if (previousTimeRef.current !== null) {
      const elapsed = (timestamp - previousTimeRef.current) / 1000;
      const { duration, isPlaying } = timelineStateRef.current;

      if (isPlaying) {
        let newTime = currentTimeRef.current + elapsed;

        if (newTime >= duration - 0.1) {
          newTime = 0;
          currentTimeRef.current = 0;
          setTimeline(prev => ({ ...prev, isPlaying: false, currentTime: 0 }));
          syncMediaElements(0, false);
          if (canvasRef.current) {
            renderEditorFrame(canvasRef.current, 0, videoClipsRef.current, assetsRef.current, textOverlaysRef.current);
          }
          previousTimeRef.current = null;
          return;
        } else {
          currentTimeRef.current = newTime;

          syncMediaElements(newTime, true);

          if (canvasRef.current) {
            renderEditorFrame(canvasRef.current, newTime, videoClipsRef.current, assetsRef.current, textOverlaysRef.current);
          }

          if (timestamp - lastStateSyncRef.current > 80) {
            lastStateSyncRef.current = timestamp;
            setTimeline(prev => ({ ...prev, currentTime: newTime }));
          }
        }
      }
    }
    previousTimeRef.current = timestamp;
    requestRef.current = requestAnimationFrame(playLoop);
  }, [syncMediaElements, canvasRef]);

  useEffect(() => {
    if (timeline.isPlaying) {
      previousTimeRef.current = null;
      lastStateSyncRef.current = 0;
      requestRef.current = requestAnimationFrame(playLoop);
    } else {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
      syncMediaElements(timeline.currentTime, false);
      if (canvasRef.current) {
        renderEditorFrame(canvasRef.current, timeline.currentTime, videoClipsRef.current, assetsRef.current, textOverlaysRef.current);
      }
    }

    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [timeline.isPlaying, playLoop, syncMediaElements, canvasRef]);


  // Keep the paused preview live when clip/text properties change from sliders or canvas drag.
  useEffect(() => {
    if (timeline.isPlaying || !canvasRef.current) return;
    renderEditorFrame(
      canvasRef.current,
      timeline.currentTime,
      videoClipsRef.current,
      assetsRef.current,
      textOverlaysRef.current
    );
  }, [videoClips, textOverlays, assets, timeline.currentTime, timeline.isPlaying, canvasRef]);

  const togglePlay = useCallback(() => {
    setTimeline(prev => ({ ...prev, isPlaying: !prev.isPlaying }));
  }, []);

  const seek = useCallback((time: number) => {
    const boundedTime = Math.max(0, Math.min(time, timelineStateRef.current.duration));
    currentTimeRef.current = boundedTime;
    setTimeline(prev => ({ ...prev, currentTime: boundedTime }));
    syncMediaElements(boundedTime, timelineStateRef.current.isPlaying);
    if (canvasRef.current) {
      renderEditorFrame(canvasRef.current, boundedTime, videoClipsRef.current, assetsRef.current, textOverlaysRef.current);
    }
  }, [syncMediaElements, canvasRef]);

  // Asset management
  const addAsset = useCallback((file: File): Promise<MediaAsset> => {
    return new Promise((resolve) => {
      const isImage = file.type.startsWith('image/');
      const type = isImage ? 'image' : (file.type.startsWith('audio/') ? 'audio' : 'video');
      const url = URL.createObjectURL(file);

      const existingAsset = assetsRef.current.find(a => a.name === file.name && !a.element);
      const id = existingAsset ? existingAsset.id : Math.random().toString(36).substring(2, 9);

      if (isImage) {
        const img = document.createElement('img');
        img.src = url;
        img.onload = () => {
          const newAsset: MediaAsset = {
            id,
            name: file.name,
            type: 'image',
            url,
            file,
            duration: 5,
            width: img.naturalWidth,
            height: img.naturalHeight,
            element: img as unknown as HTMLImageElement & HTMLVideoElement
          };
          setAssets(prev => {
            const exists = prev.some(a => a.id === id);
            if (exists) return prev.map(a => a.id === id ? newAsset : a);
            return [...prev, newAsset];
          });
          resolve(newAsset);
        };
        return;
      }

      if (type === 'video') {
        const video = document.createElement('video');
        video.src = url;
        video.preload = 'auto';
        video.muted = false;
        video.playsInline = true;
        video.crossOrigin = 'anonymous';

        video.onloadedmetadata = () => {
          const newAsset: MediaAsset = {
            id,
            name: file.name,
            type,
            url,
            file,
            duration: video.duration,
            width: video.videoWidth,
            height: video.videoHeight,
            element: video
          };
          setAssets(prev => {
            const exists = prev.some(a => a.id === id);
            if (exists) {
              return prev.map(a => a.id === id ? newAsset : a);
            } else {
              return [...prev, newAsset];
            }
          });
          generateThumbnails(file).then(thumbnails => {
            setAssets(prev => prev.map(a => a.id === id ? { ...a, thumbnails } : a));
          }).catch(() => {});
          resolve(newAsset);
        };
      } else {
        const audio = document.createElement('audio');
        audio.src = url;
        audio.preload = 'auto';

        audio.onloadedmetadata = () => {
          const newAsset: MediaAsset = {
            id,
            name: file.name,
            type,
            url,
            file,
            duration: audio.duration,
            element: audio
          };
          setAssets(prev => {
            const exists = prev.some(a => a.id === id);
            if (exists) {
              return prev.map(a => a.id === id ? newAsset : a);
            } else {
              return [...prev, newAsset];
            }
          });
          generateWaveform(file).then(waveformData => {
            setAssets(prev => prev.map(a => a.id === id ? { ...a, waveformData } : a));
          }).catch(() => {});
          resolve(newAsset);
        };
      }
    });
  }, []);

  const deleteAsset = useCallback((assetId: string) => {
    const newVideoClips = videoClipsRef.current.filter(c => c.assetId !== assetId);
    const newAudioClips = audioClipsRef.current.filter(c => c.assetId !== assetId);

    pushToHistory({
      videoClips: newVideoClips,
      audioClips: newAudioClips,
      textOverlays: textOverlaysRef.current
    });

    setAssets(prev => {
      const asset = prev.find(a => a.id === assetId);
      if (asset) {
        URL.revokeObjectURL(asset.url);
        asset.element?.remove();
      }
      return prev.filter(a => a.id !== assetId);
    });
    setVideoClips(newVideoClips);
    setAudioClips(newAudioClips);
    setTimeline(prev => ({ ...prev, selectedId: null, selectedType: null }));
  }, [pushToHistory]);

  // Video Clip management
  const addVideoClip = useCallback((assetId: string, options: number | { startInTimeline?: number; trackIndex?: number } = 0) => {
    const asset = assetsRef.current.find(a => a.id === assetId);
    if (!asset || (asset.type !== 'video' && asset.type !== 'image')) return;

    const startInTimeline = typeof options === 'number'
      ? timelineStateRef.current.currentTime
      : options.startInTimeline ?? timelineStateRef.current.currentTime;
    const trackIndex = typeof options === 'number' ? options : options.trackIndex ?? 0;

    const newClip: VideoClip = {
      id: `clip_${Math.random().toString(36).substring(2, 9)}`,
      assetId,
      name: asset.name,
      startInTimeline,
      duration: asset.type === 'image' ? 5 : asset.duration,
      startInMedia: 0,
      speed: 1,
      volume: 1,
      filters: { ...DEFAULT_FILTERS },
      transition: { in: { ...DEFAULT_TRANSITION.in }, out: { ...DEFAULT_TRANSITION.out } },
      trackIndex,
      clipType: asset.type === 'image' ? 'image' : 'video',
      transform: { ...DEFAULT_TRANSFORM }
    };

    const newVideoClips = [...videoClipsRef.current, newClip].sort((a, b) => a.startInTimeline - b.startInTimeline);
    pushToHistory({
      videoClips: newVideoClips,
      audioClips: audioClipsRef.current,
      textOverlays: textOverlaysRef.current
    });
    setVideoClips(newVideoClips);
  }, [pushToHistory]);

  const updateVideoClip = useCallback((clipId: string, updates: Partial<VideoClip>, skipHistory = false) => {
    const newVideoClips = videoClipsRef.current.map(clip => {
      if (clip.id !== clipId) return clip;
      const next = { ...clip, ...updates };
      return { ...next, transition: normalizeTransition(next.transition) };
    });
    if (!skipHistory) {
      pushToHistory({
        videoClips: newVideoClips,
        audioClips: audioClipsRef.current,
        textOverlays: textOverlaysRef.current
      });
    }
    setVideoClips(newVideoClips);
  }, [pushToHistory]);

  const splitVideoClip = useCallback((clipId: string, timelineTime: number) => {
    const clips = videoClipsRef.current;
    const clipIndex = clips.findIndex(c => c.id === clipId);
    if (clipIndex === -1) return;

    const clip = clips[clipIndex];
    if (timelineTime <= clip.startInTimeline || timelineTime >= clip.startInTimeline + clip.duration) {
      return;
    }

    const timeOffset = timelineTime - clip.startInTimeline;
    const mediaSplitPoint = clip.startInMedia + timeOffset * clip.speed;

    const secondClip: VideoClip = {
      ...clip,
      id: `clip_${Math.random().toString(36).substring(2, 9)}`,
      startInTimeline: timelineTime,
      duration: clip.duration - timeOffset,
      startInMedia: mediaSplitPoint,
      transition: { in: { ...DEFAULT_TRANSITION.in }, out: { ...DEFAULT_TRANSITION.out } }
    };

    const updatedFirstClip: VideoClip = {
      ...clip,
      duration: timeOffset
    };

    const newVideoClips = [...clips.filter(c => c.id !== clipId), updatedFirstClip, secondClip]
      .sort((a, b) => a.startInTimeline - b.startInTimeline);

    pushToHistory({
      videoClips: newVideoClips,
      audioClips: audioClipsRef.current,
      textOverlays: textOverlaysRef.current
    });
    setVideoClips(newVideoClips);
  }, [pushToHistory]);

  // Audio Clip management
  const addAudioClip = useCallback((assetId: string, options: { startInTimeline?: number; trackIndex?: number } = {}) => {
    const asset = assetsRef.current.find(a => a.id === assetId);
    if (!asset || asset.type !== 'audio') return;

    const startInTimeline = options.startInTimeline ?? timelineStateRef.current.currentTime;
    const trackIndex = options.trackIndex ?? 0;

    const newClip: AudioClip = {
      id: `audio_${Math.random().toString(36).substring(2, 9)}`,
      assetId,
      name: asset.name,
      startInTimeline,
      duration: asset.duration,
      startInMedia: 0,
      volume: 1,
      trackIndex
    };

    const newAudioClips = [...audioClipsRef.current, newClip];
    pushToHistory({
      videoClips: videoClipsRef.current,
      audioClips: newAudioClips,
      textOverlays: textOverlaysRef.current
    });
    setAudioClips(newAudioClips);
  }, [pushToHistory]);

  const updateAudioClip = useCallback((clipId: string, updates: Partial<AudioClip>, skipHistory = false) => {
    const newAudioClips = audioClipsRef.current.map(clip => clip.id === clipId ? { ...clip, ...updates } : clip);
    if (!skipHistory) {
      pushToHistory({
        videoClips: videoClipsRef.current,
        audioClips: newAudioClips,
        textOverlays: textOverlaysRef.current
      });
    }
    setAudioClips(newAudioClips);
  }, [pushToHistory]);

  // Text Overlay management
  const addTextOverlay = useCallback((options: { startInTimeline?: number; trackIndex?: number } = {}) => {
    const startInTimeline = options.startInTimeline ?? timelineStateRef.current.currentTime;
    const trackIndex = options.trackIndex ?? 0;

    const newOverlay: TextOverlay = {
      id: `text_${Math.random().toString(36).substring(2, 9)}`,
      text: 'EDITAR TEXTO',
      startInTimeline,
      duration: 3,
      trackIndex,
      x: 50,
      y: 75,
      style: {
        fontSize: 36,
        color: '#ffffff',
        strokeColor: '#000000',
        strokeWidth: 4
      }
    };

    const newTextOverlays = [...textOverlaysRef.current, newOverlay];
    pushToHistory({
      videoClips: videoClipsRef.current,
      audioClips: audioClipsRef.current,
      textOverlays: newTextOverlays
    });
    setTextOverlays(newTextOverlays);
  }, [pushToHistory]);

  const updateTextOverlay = useCallback((id: string, updates: Partial<TextOverlay>, skipHistory = false) => {
    const newTextOverlays = textOverlaysRef.current.map(o => o.id === id ? { ...o, ...updates } : o);
    if (!skipHistory) {
      pushToHistory({
        videoClips: videoClipsRef.current,
        audioClips: audioClipsRef.current,
        textOverlays: newTextOverlays
      });
    }
    setTextOverlays(newTextOverlays);
  }, [pushToHistory]);

  // Delete clip
  const deleteClip = useCallback((id: string, type: 'video' | 'audio' | 'text') => {
    const newVideoClips = type === 'video' ? videoClipsRef.current.filter(c => c.id !== id) : videoClipsRef.current;
    const newAudioClips = type === 'audio' ? audioClipsRef.current.filter(c => c.id !== id) : audioClipsRef.current;
    const newTextOverlays = type === 'text' ? textOverlaysRef.current.filter(c => c.id !== id) : textOverlaysRef.current;

    pushToHistory({ videoClips: newVideoClips, audioClips: newAudioClips, textOverlays: newTextOverlays });

    setVideoClips(newVideoClips);
    setAudioClips(newAudioClips);
    setTextOverlays(newTextOverlays);
    setTimeline(prev => {
      if (prev.selectedId === id) {
        return { ...prev, selectedId: null, selectedType: null };
      }
      return prev;
    });
  }, [pushToHistory]);

  // Ripple delete: remove clip and shift subsequent clips on the same track left
  const deleteClipRipple = useCallback((id: string, type: 'video' | 'audio' | 'text') => {
    let newVideoClips = videoClipsRef.current;
    let newAudioClips = audioClipsRef.current;
    let newTextOverlays = textOverlaysRef.current;

    if (type === 'video') {
      const clip = videoClipsRef.current.find(c => c.id === id);
      if (!clip) return;
      const { startInTimeline: deletedStart, duration: deletedDuration, trackIndex: deletedTrackIndex } = clip;
      const filtered = videoClipsRef.current.filter(c => c.id !== id);
      newVideoClips = filtered.map(c =>
        c.trackIndex === deletedTrackIndex && c.startInTimeline > deletedStart
          ? { ...c, startInTimeline: Math.max(0, c.startInTimeline - deletedDuration) }
          : c
      );
    } else if (type === 'audio') {
      const clip = audioClipsRef.current.find(c => c.id === id);
      if (!clip) return;
      const { startInTimeline: deletedStart, duration: deletedDuration, trackIndex: deletedTrackIndex } = clip;
      const filtered = audioClipsRef.current.filter(c => c.id !== id);
      newAudioClips = filtered.map(c =>
        (c.trackIndex ?? 0) === (deletedTrackIndex ?? 0) && c.startInTimeline > deletedStart
          ? { ...c, startInTimeline: Math.max(0, c.startInTimeline - deletedDuration) }
          : c
      );
    } else {
      const overlay = textOverlaysRef.current.find(c => c.id === id);
      if (!overlay) return;
      const { startInTimeline: deletedStart, duration: deletedDuration, trackIndex: deletedTrackIndex } = overlay;
      const filtered = textOverlaysRef.current.filter(c => c.id !== id);
      newTextOverlays = filtered.map(c =>
        (c.trackIndex ?? 0) === (deletedTrackIndex ?? 0) && c.startInTimeline > deletedStart
          ? { ...c, startInTimeline: Math.max(0, c.startInTimeline - deletedDuration) }
          : c
      );
    }

    pushToHistory({ videoClips: newVideoClips, audioClips: newAudioClips, textOverlays: newTextOverlays });
    setVideoClips(newVideoClips);
    setAudioClips(newAudioClips);
    setTextOverlays(newTextOverlays);
    setTimeline(prev =>
      prev.selectedId === id ? { ...prev, selectedId: null, selectedType: null } : prev
    );
  }, [pushToHistory]);

  // Marker management
  const addMarker = useCallback((time: number, label?: string) => {
    const newMarker: TimelineMarker = {
      id: `marker_${Math.random().toString(36).substring(2, 9)}`,
      time: Math.max(0, time),
      label,
      color: 'var(--color-accent)'
    };
    setTimeline(prev => ({
      ...prev,
      markers: [...prev.markers, newMarker].sort((a, b) => a.time - b.time)
    }));
  }, []);

  const removeMarker = useCallback((markerId: string) => {
    setTimeline(prev => ({
      ...prev,
      markers: prev.markers.filter(m => m.id !== markerId)
    }));
  }, []);

  // Zoom management
  const setZoom = useCallback((zoom: number) => {
    setTimeline(prev => ({ ...prev, zoom: Math.max(15, Math.min(zoom, 300)) }));
  }, []);

  // Handle selection
  const selectElement = useCallback((id: string | null, type: 'video' | 'audio' | 'text' | null) => {
    setTimeline(prev => ({ ...prev, selectedId: id, selectedType: type }));
  }, []);

  // Clear timeline and dispose elements
  const clearTimeline = useCallback(() => {
    assetsRef.current.forEach(a => {
      URL.revokeObjectURL(a.url);
      a.element?.remove();
    });
    setAssets([]);
    setVideoClips([]);
    setAudioClips([]);
    setTextOverlays([]);
    setTimeline({
      currentTime: 0,
      duration: 120,
      isPlaying: false,
      zoom: 60,
      selectedId: null,
      selectedType: null,
      markers: []
    });
    historyRef.current = [{ videoClips: [], audioClips: [], textOverlays: [] }];
    historyIndexRef.current = 0;
    audioProcessor.destroy();
  }, []);

  return {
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
    removeMarker,
    setAssets,
    setVideoClips,
    setAudioClips,
    setTextOverlays,
    setTimeline,
    undo,
    redo,
    captureSnapshot
  };
}
export type UseVideoEditorReturn = ReturnType<typeof useVideoEditor>;
