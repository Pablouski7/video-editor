export interface MediaAsset {
  id: string;
  name: string;
  type: 'video' | 'audio';
  url: string;
  file: File;
  duration: number;
  width?: number; // For video
  height?: number; // For video
  element?: HTMLVideoElement | HTMLAudioElement; // Pre-created element for caching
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

export type TransitionType = 'none' | 'fade-black' | 'crossfade' | 'slide-left';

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
  transition: {
    type: TransitionType;
    duration: number;      // duration of transition at the start of this clip, in seconds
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
}

export interface TextOverlay {
  id: string;
  text: string;
  startInTimeline: number;
  duration: number;
  x: number; // 0 to 100 (% width)
  y: number; // 0 to 100 (% height)
  style: {
    fontSize: number; // px
    color: string;    // hex
    strokeColor: string;
    strokeWidth: number;
  };
}

export interface TimelineState {
  currentTime: number; // playhead position in seconds
  duration: number;    // total duration of the project in seconds
  isPlaying: boolean;
  zoom: number;        // pixels per second (UI zoom level)
  selectedId: string | null;
  selectedType: 'video' | 'audio' | 'text' | null;
}
