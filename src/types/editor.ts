export interface MediaAsset {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'image';
  url: string;
  file: File;
  duration: number;
  width?: number; // For video
  height?: number; // For video
  element?: HTMLVideoElement | HTMLAudioElement; // Pre-created element for caching
  waveformData?: Float32Array;  // For audio clips — generated on load
  thumbnails?: string[];        // For video clips — JPEG data URLs, generated on load
}

export interface VideoFilters {
  brightness: number;  // 0 to 2 (1 is default)
  contrast: number;    // 0 to 2 (1 is default)
  saturation: number;  // 0 to 2 (1 is default)
  grayscale: number;   // 0 to 1
  sepia: number;       // 0 to 1
  invert: number;      // 0 to 1
  blur: number;        // px (0 is default)
}

export type TransitionType = 'none' | 'fade-black' | 'crossfade' | 'slide-left' | 'zoom-in' | 'wipe-right' | 'push-up';

export interface ClipTransitionEdge {
  type: TransitionType;
  duration: number;
}

export interface ClipTransition {
  in: ClipTransitionEdge;
  out: ClipTransitionEdge;
}

export type LegacyClipTransition = ClipTransitionEdge;

export const DEFAULT_TRANSITION: ClipTransition = {
  in: { type: 'none', duration: 0 },
  out: { type: 'none', duration: 0 },
};

export interface ClipTransform {
  cropX: number;   // 0-1 (fraction of source video width, from left)
  cropY: number;   // 0-1 (fraction of height, from top)
  cropW: number;   // 0-1 (fraction of width to use, default 1)
  cropH: number;   // 0-1 (fraction of height to use, default 1)
  panX: number;    // -1 to 1 (horizontal offset on canvas)
  panY: number;    // -1 to 1 (vertical offset on canvas)
  scale: number;   // 0.1 to 3.0 (scale, default 1)
}

export const DEFAULT_TRANSFORM: ClipTransform = {
  cropX: 0, cropY: 0, cropW: 1, cropH: 1,
  panX: 0, panY: 0, scale: 1
};

export interface VideoClip {
  id: string;
  assetId: string;
  name: string;
  startInTimeline: number; // in seconds
  duration: number;        // in seconds (timeline duration)
  startInMedia: number;    // in seconds (start crop point in original file)
  speed: number;           // playback speed multiplier (default 1)
  volume: number;          // clip volume (0 to 1)
  filters: VideoFilters;
  transition: ClipTransition | LegacyClipTransition; // Legacy format is normalized on load/render
  trackIndex: number;           // 0 = main track, 1+ = overlay/PiP (default 0)
  clipType: 'video' | 'image'; // default 'video'
  transform: ClipTransform;     // crop/pan/zoom, default DEFAULT_TRANSFORM
  pip?: {                       // only for trackIndex >= 1
    x: number;     // 0-100 (% of canvas from left)
    y: number;     // 0-100 (% of canvas from top)
    scale: number; // 0.1-1.0 (scale relative to canvas)
  };
}

export interface AudioClip {
  id: string;
  assetId: string;
  name: string;
  startInTimeline: number; // in seconds
  duration: number;        // in seconds
  startInMedia: number;    // in seconds
  volume: number;          // volume multiplier (0 to 1)
  trackIndex: number;      // audio layer index
}

export interface TextOverlay {
  id: string;
  text: string;
  startInTimeline: number;
  duration: number;
  trackIndex: number; // text layer index
  x: number; // 0 to 100 (% width)
  y: number; // 0 to 100 (% height)
  style: {
    fontSize: number; // px
    color: string;    // hex
    strokeColor: string;
    strokeWidth: number;
  };
}

export interface EditorSnapshot {
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  textOverlays: TextOverlay[];
}

export interface TimelineMarker {
  id: string;
  time: number;     // in seconds
  label?: string;
  color?: string;   // hex color, default var(--color-accent)
}

export interface TimelineState {
  currentTime: number; // playhead position in seconds
  duration: number;    // total duration of the project in seconds
  isPlaying: boolean;
  zoom: number;        // pixels per second (UI zoom level)
  selectedId: string | null;
  selectedType: 'video' | 'audio' | 'text' | null;
  markers: TimelineMarker[];  // array of markers, default []
}
