import { VideoClip, MediaAsset, TextOverlay } from '../types/editor';
import { renderEditorFrame } from './videoProcessor';
import { audioProcessor } from './audioProcessor';

function getSupportedMimeType() {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4;codecs=h264,aac',
    'video/mp4'
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export interface ExportOptions {
  canvas: HTMLCanvasElement;
  duration: number;
  clips: VideoClip[];
  assets: MediaAsset[];
  textOverlays: TextOverlay[];
  fps?: number;
  width?: number;    // resolución de exportación (default: canvas.width)
  height?: number;   // resolución de exportación (default: canvas.height)
  signal?: AbortSignal; // para cancelar la exportación
  onProgress: (progress: number) => void;
}

export function exportVideoProject({
  canvas,
  duration,
  clips,
  assets,
  textOverlays,
  fps = 30,
  width,
  height,
  signal,
  onProgress
}: ExportOptions): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // 1. Prepare audio processor for export
    audioProcessor.init();
    const exportAudioDest = audioProcessor.getExportDestination();

    // Canvas de exportación separado para no afectar el preview
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width ?? canvas.width;
    exportCanvas.height = height ?? canvas.height;

    // 2. Capture canvas stream
    const canvasStream = exportCanvas.captureStream(fps);
    const tracks = [...canvasStream.getVideoTracks()];

    // 3. Combine with audio if available
    if (exportAudioDest && exportAudioDest.stream.getAudioTracks().length > 0) {
      tracks.push(...exportAudioDest.stream.getAudioTracks());
    }

    const combinedStream = new MediaStream(tracks);
    const mimeType = getSupportedMimeType();
    
    if (!mimeType) {
      reject(new Error("No supported video mimeType found for MediaRecorder in this browser."));
      return;
    }

    let mediaRecorder: MediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(combinedStream, { mimeType });
    } catch (e) {
      console.warn("Failed to create MediaRecorder with mimeType, falling back to default:", e);
      mediaRecorder = new MediaRecorder(combinedStream);
    }

    const chunks: Blob[] = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    // Keep track of original audio volumes and element states to restore them after
    const originalPlayStates = assets.map(asset => {
      const el = asset.element;
      return {
        id: asset.id,
        currentTime: el ? el.currentTime : 0,
        paused: el ? el.paused : true
      };
    });

    // Pause all elements initially
    assets.forEach(a => a.element?.pause());

    mediaRecorder.onstop = () => {
      // Restore elements
      originalPlayStates.forEach(state => {
        const asset = assets.find(a => a.id === state.id);
        if (asset && asset.element) {
          asset.element.currentTime = state.currentTime;
          if (!state.paused) {
            asset.element.play().catch(() => {});
          }
        }
      });

      const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'video/webm' });
      resolve(blob);
    };

    // 4. Start recording
    mediaRecorder.start();

    // 5. Run the export render-and-seek loop in real-time
    let exportTime = 0;
    const interval = 1000 / fps; // ms per frame
    
    // Play all active videos/audios synchronously at the start
    // We will seek them to their starting offset
    const playActiveMedia = (time: number) => {
      assets.forEach(asset => {
        const videoClip = clips.find(c => c.assetId === asset.id && time >= c.startInTimeline && time < c.startInTimeline + c.duration);
        if (videoClip && asset.element) {
          const mediaTime = videoClip.startInMedia + (time - videoClip.startInTimeline) * videoClip.speed;
          asset.element.currentTime = mediaTime;
          asset.element.volume = videoClip.volume;
          
          // Connect to audio processor
          audioProcessor.connectElement(videoClip.id, asset.element);
          audioProcessor.setVolume(videoClip.id, videoClip.volume);
          
          if (asset.element.paused) {
            asset.element.play().catch(() => {});
          }
        } else if (asset.element) {
          // Pause and mute assets not active at this moment
          asset.element.pause();
        }
      });
    };

    const startTime = performance.now();

    const exportFrame = () => {
      // Verificar cancelación
      if (signal?.aborted) {
        assets.forEach(a => a.element?.pause());
        mediaRecorder.stop();
        reject(new DOMException('Export cancelled by user', 'AbortError'));
        return;
      }

      const elapsedWallClock = (performance.now() - startTime) / 1000;
      
      // We run in real-time speed to let MediaRecorder capture frames properly with audio
      exportTime = Math.min(elapsedWallClock, duration);
      
      // Update media playhead positions
      playActiveMedia(exportTime);

      // Render the frame onto export canvas
      renderEditorFrame(exportCanvas, exportTime, clips, assets, textOverlays);

      // Update progress callback
      const progress = Math.min(Math.round((exportTime / duration) * 100), 99);
      onProgress(progress);

      if (exportTime < duration) {
        setTimeout(exportFrame, interval);
      } else {
        // Finished exporting
        onProgress(100);
        assets.forEach(a => a.element?.pause());
        mediaRecorder.stop();
      }
    };

    // Trigger first frame
    exportFrame();
  });
}
