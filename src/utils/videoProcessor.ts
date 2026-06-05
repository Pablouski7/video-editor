import { VideoClip, MediaAsset, TextOverlay, VideoFilters } from '../types/editor';

// Utility to apply filters to a Canvas 2D context
export function applyFiltersToContext(ctx: CanvasRenderingContext2D, filters: VideoFilters) {
  const filterParts: string[] = [];

  if (filters.brightness !== 1) filterParts.push(`brightness(${filters.brightness * 100}%)`);
  if (filters.contrast !== 1) filterParts.push(`contrast(${filters.contrast * 100}%)`);
  if (filters.saturation !== 1) filterParts.push(`saturate(${filters.saturation * 100}%)`);
  if (filters.grayscale > 0) filterParts.push(`grayscale(${filters.grayscale * 100}%)`);
  if (filters.sepia > 0) filterParts.push(`sepia(${filters.sepia * 100}%)`);
  if (filters.invert > 0) filterParts.push(`invert(${filters.invert * 100}%)`);
  if (filters.blur > 0) filterParts.push(`blur(${filters.blur}px)`);

  ctx.filter = filterParts.length > 0 ? filterParts.join(' ') : 'none';
}

// Draw a single frame of a video asset onto the canvas with scaling
export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement,
  width: number,
  height: number,
  filters: VideoFilters
) {
  ctx.save();
  applyFiltersToContext(ctx, filters);
  
  // Draw video fitting the canvas size
  ctx.drawImage(videoEl, 0, 0, width, height);
  
  ctx.restore();
}

// Main rendering function for the video editor canvas.
// This is a PURE draw function — it never sets videoEl.currentTime.
// All seeking/sync is handled exclusively by syncMediaPlayback in the hook.
export function renderEditorFrame(
  canvas: HTMLCanvasElement,
  currentTime: number,
  clips: VideoClip[],
  assets: MediaAsset[],
  textOverlays: TextOverlay[]
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height } = canvas;

  // Find active video clips at the current playhead
  // Sort clips by start time so we process them chronologically
  const sortedClips = [...clips].sort((a, b) => a.startInTimeline - b.startInTimeline);
  
  // Find which clip is currently active
  let activeClip: VideoClip | null = null;
  let activeClipIndex = -1;

  for (let i = 0; i < sortedClips.length; i++) {
    const clip = sortedClips[i];
    const clipEnd = clip.startInTimeline + clip.duration;
    if (currentTime >= clip.startInTimeline && currentTime <= clipEnd) {
      activeClip = clip;
      activeClipIndex = i;
      break;
    }
  }

  if (activeClip) {
    const asset = assets.find(a => a.id === activeClip!.assetId);
    const videoEl = asset?.element as HTMLVideoElement | undefined;

    if (videoEl && videoEl.readyState >= 2) {
      // We have a drawable frame — safe to clear and redraw
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      const timeInClip = currentTime - activeClip.startInTimeline;

      // Check if there is a transition active at the start of this clip
      const transitionDuration = activeClip.transition.duration;
      const isInTransition = transitionDuration > 0 && timeInClip <= transitionDuration;
      
      // Get the previous clip to transition from
      const prevClip = activeClipIndex > 0 ? sortedClips[activeClipIndex - 1] : null;
      const prevAsset = prevClip ? assets.find(a => a.id === prevClip.assetId) : null;
      const prevVideoEl = prevAsset?.element as HTMLVideoElement | undefined;

      if (isInTransition && prevClip && prevVideoEl && prevVideoEl.readyState >= 2) {
        const progress = timeInClip / transitionDuration; // 0 to 1
        const transType = activeClip.transition.type;

        if (transType === 'fade-black') {
          // Fade to black then fade in to current clip
          if (progress < 0.5) {
            // Fade out previous
            const alpha = 1 - (progress * 2);
            ctx.save();
            ctx.globalAlpha = alpha;
            drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters);
            ctx.restore();
          } else {
            // Fade in current
            const alpha = (progress - 0.5) * 2;
            ctx.save();
            ctx.globalAlpha = alpha;
            drawVideoFrame(ctx, videoEl, width, height, activeClip.filters);
            ctx.restore();
          }
        } else if (transType === 'crossfade') {
          // Blended overlay
          ctx.save();
          drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters);
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = progress;
          drawVideoFrame(ctx, videoEl, width, height, activeClip.filters);
          ctx.restore();
        } else if (transType === 'slide-left') {
          // Slide left transition
          ctx.save();
          ctx.translate(-progress * width, 0);
          drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters);
          ctx.restore();

          ctx.save();
          ctx.translate((1 - progress) * width, 0);
          drawVideoFrame(ctx, videoEl, width, height, activeClip.filters);
          ctx.restore();
        } else {
          // Default fallback (no transition, just draw active)
          drawVideoFrame(ctx, videoEl, width, height, activeClip.filters);
        }
      } else {
        // No transition, standard frame draw
        drawVideoFrame(ctx, videoEl, width, height, activeClip.filters);
      }
    } else {
      // Video is NOT ready (seeking / buffering) — preserve last canvas content
      // Do NOT clear to black here. This prevents the flicker.
      return;
    }
  } else {
    // No active clip at this time — show black background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
  }

  // Draw Text Overlays
  textOverlays.forEach(overlay => {
    const overlayEnd = overlay.startInTimeline + overlay.duration;
    if (currentTime >= overlay.startInTimeline && currentTime <= overlayEnd) {
      ctx.save();
      
      const posX = (overlay.x / 100) * width;
      const posY = (overlay.y / 100) * height;
      
      // Responsive font size relative to canvas height (standard height ~720px)
      const scaleFactor = height / 540; 
      const scaledFontSize = Math.round(overlay.style.fontSize * scaleFactor);

      ctx.font = `bold ${scaledFontSize}px var(--font-sans)`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Draw text stroke if configured
      if (overlay.style.strokeWidth > 0) {
        ctx.strokeStyle = overlay.style.strokeColor;
        ctx.lineWidth = overlay.style.strokeWidth * scaleFactor;
        ctx.strokeText(overlay.text, posX, posY);
      }

      // Draw text fill
      ctx.fillStyle = overlay.style.color;
      ctx.fillText(overlay.text, posX, posY);
      
      ctx.restore();
    }
  });
}
