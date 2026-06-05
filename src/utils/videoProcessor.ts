import { VideoClip, MediaAsset, TextOverlay, VideoFilters, ClipTransform, DEFAULT_TRANSFORM, ClipTransition, ClipTransitionEdge, DEFAULT_TRANSITION } from '../types/editor';


export function normalizeTransition(transition: VideoClip['transition'] | undefined): ClipTransition {
  if (!transition) return DEFAULT_TRANSITION;
  if ('type' in transition) {
    return {
      in: transition,
      out: DEFAULT_TRANSITION.out,
    };
  }
  return {
    in: transition.in ?? DEFAULT_TRANSITION.in,
    out: transition.out ?? DEFAULT_TRANSITION.out,
  };
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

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

// Draw a single frame of a video/image asset onto the canvas with crop + pan + scale
export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement | HTMLImageElement,
  width: number,
  height: number,
  filters: VideoFilters,
  transform: ClipTransform = DEFAULT_TRANSFORM
) {
  ctx.save();
  applyFiltersToContext(ctx, filters);

  // Determine source dimensions
  const sourceW = (videoEl instanceof HTMLVideoElement) ? videoEl.videoWidth : (videoEl as HTMLImageElement).naturalWidth;
  const sourceH = (videoEl instanceof HTMLVideoElement) ? videoEl.videoHeight : (videoEl as HTMLImageElement).naturalHeight;

  // Source rectangle (crop)
  const sx = transform.cropX * sourceW;
  const sy = transform.cropY * sourceH;
  const sw = transform.cropW * sourceW;
  const sh = transform.cropH * sourceH;

  // Destination (pan + scale)
  const dw = width * transform.scale;
  const dh = height * transform.scale;
  const dx = (width - dw) / 2 + transform.panX * width;
  const dy = (height - dh) / 2 + transform.panY * height;

  ctx.drawImage(videoEl, sx, sy, sw, sh, dx, dy, dw, dh);

  ctx.restore();
}

// Render a transition between two clips
function renderTransition(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement,
  prevVideoEl: HTMLVideoElement,
  activeClip: VideoClip,
  prevClip: VideoClip,
  progress: number,
  width: number,
  height: number
) {
  const transType = normalizeTransition(activeClip.transition).in.type;

  if (transType === 'fade-black') {
    if (progress < 0.5) {
      const alpha = 1 - progress * 2;
      ctx.save(); ctx.globalAlpha = alpha;
      drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters, prevClip.transform);
      ctx.restore();
    } else {
      const alpha = (progress - 0.5) * 2;
      ctx.save(); ctx.globalAlpha = alpha;
      drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
      ctx.restore();
    }
  } else if (transType === 'crossfade') {
    drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters, prevClip.transform);
    ctx.save(); ctx.globalAlpha = progress;
    drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
    ctx.restore();
  } else if (transType === 'slide-left') {
    ctx.save(); ctx.translate(-progress * width, 0);
    drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters, prevClip.transform);
    ctx.restore();
    ctx.save(); ctx.translate((1 - progress) * width, 0);
    drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
    ctx.restore();
  } else if (transType === 'zoom-in') {
    // The previous clip shrinks, new clip appears underneath
    drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
    const scale = 1 + (1 - progress) * 0.5;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-width / 2, -height / 2);
    ctx.globalAlpha = 1 - progress;
    drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters, prevClip.transform);
    ctx.restore();
  } else if (transType === 'wipe-right') {
    // Previous clip visible, new clip revealed from left to right
    drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters, prevClip.transform);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width * progress, height);
    ctx.clip();
    drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
    ctx.restore();
  } else if (transType === 'push-up') {
    // Vertical slide: previous clip exits upward, new clip enters from below
    ctx.save(); ctx.translate(0, -progress * height);
    drawVideoFrame(ctx, prevVideoEl, width, height, prevClip.filters, prevClip.transform);
    ctx.restore();
    ctx.save(); ctx.translate(0, (1 - progress) * height);
    drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
    ctx.restore();
  } else {
    drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
  }
}


function renderSingleClipWithEdgeTransition(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement | HTMLImageElement,
  clip: VideoClip,
  edge: ClipTransitionEdge,
  progress: number,
  width: number,
  height: number,
  direction: 'in' | 'out'
) {
  const easedProgress = clamp01(progress);
  const isOut = direction === 'out';
  const reveal = isOut ? 1 - easedProgress : easedProgress;
  const hide = isOut ? easedProgress : 1 - easedProgress;

  if (edge.type === 'none') {
    drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
    return;
  }

  if (edge.type === 'fade-black' || edge.type === 'crossfade') {
    ctx.save();
    ctx.globalAlpha = reveal;
    drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
    ctx.restore();
    return;
  }

  if (edge.type === 'slide-left') {
    ctx.save();
    ctx.translate(isOut ? -hide * width : (1 - reveal) * width, 0);
    drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
    ctx.restore();
    return;
  }

  if (edge.type === 'zoom-in') {
    const scale = isOut ? 1 + hide * 0.35 : 1 + (1 - reveal) * 0.35;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-width / 2, -height / 2);
    ctx.globalAlpha = reveal;
    drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
    ctx.restore();
    return;
  }

  if (edge.type === 'wipe-right') {
    ctx.save();
    ctx.beginPath();
    const clipW = width * reveal;
    ctx.rect(isOut ? width - clipW : 0, 0, clipW, height);
    ctx.clip();
    drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
    ctx.restore();
    return;
  }

  if (edge.type === 'push-up') {
    ctx.save();
    ctx.translate(0, isOut ? -hide * height : (1 - reveal) * height);
    drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
    ctx.restore();
    return;
  }

  drawVideoFrame(ctx, videoEl, width, height, clip.filters, clip.transform);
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

  // Clear canvas
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // Sort clips by startInTimeline for chronological processing
  const sortedClips = [...clips].sort((a, b) => a.startInTimeline - b.startInTimeline);

  // Group active clips by trackIndex (one active clip per track at a time)
  const activeByTrack = new Map<number, VideoClip>();
  for (const clip of sortedClips) {
    const clipEnd = clip.startInTimeline + clip.duration;
    if (currentTime >= clip.startInTimeline && currentTime <= clipEnd) {
      if (!activeByTrack.has(clip.trackIndex)) {
        activeByTrack.set(clip.trackIndex, clip);
      }
    }
  }

  if (activeByTrack.size > 0) {
    // Render tracks in trackIndex order (lowest first = bottom layer)
    const trackIndices = Array.from(activeByTrack.keys()).sort((a, b) => a - b);

    for (const trackIdx of trackIndices) {
      const activeClip = activeByTrack.get(trackIdx)!;
      const asset = assets.find(a => a.id === activeClip.assetId);

      if (activeClip.clipType === 'image') {
        // Render static image
        const imageEl = asset?.element as unknown as HTMLImageElement | undefined;
        if (imageEl && imageEl.complete && imageEl.naturalWidth > 0) {
          ctx.save();
          if (activeClip.pip && trackIdx > 0) {
            // PiP mode: configurable position and scale
            const pipW = width * activeClip.pip.scale;
            const pipH = height * activeClip.pip.scale;
            const pipX = (activeClip.pip.x / 100) * width;
            const pipY = (activeClip.pip.y / 100) * height;
            applyFiltersToContext(ctx, activeClip.filters);
            ctx.drawImage(imageEl, pipX, pipY, pipW, pipH);
          } else if (trackIdx === 0) {
            const timeInClip = currentTime - activeClip.startInTimeline;
            const transition = normalizeTransition(activeClip.transition);
            const inDuration = Math.min(transition.in.duration, activeClip.duration / 2);
            const outDuration = Math.min(transition.out.duration, activeClip.duration / 2);
            const isInTransition = transition.in.type !== 'none' && inDuration > 0 && timeInClip <= inDuration;
            const isOutTransition = transition.out.type !== 'none' && outDuration > 0 && timeInClip >= activeClip.duration - outDuration;
            if (isOutTransition) {
              renderSingleClipWithEdgeTransition(ctx, imageEl, activeClip, transition.out, (timeInClip - (activeClip.duration - outDuration)) / outDuration, width, height, 'out');
            } else if (isInTransition) {
              renderSingleClipWithEdgeTransition(ctx, imageEl, activeClip, transition.in, timeInClip / inDuration, width, height, 'in');
            } else {
              drawVideoFrame(ctx, imageEl, width, height, activeClip.filters, activeClip.transform);
            }
          } else {
            ctx.globalAlpha = 0.85;
            drawVideoFrame(ctx, imageEl, width, height, activeClip.filters, activeClip.transform);
            ctx.globalAlpha = 1;
          }
          ctx.restore();
        }
      } else {
        // Render video
        const videoEl = asset?.element as HTMLVideoElement | undefined;
        if (!videoEl || videoEl.readyState < 2) {
          if (trackIdx === 0) return; // If main track is not ready, avoid flicker
          continue;
        }

        ctx.save();

        if (activeClip.pip && trackIdx > 0) {
          // PiP mode: configurable position and scale
          const pipScale = activeClip.pip.scale ?? 0.3;
          const pipW = width * pipScale;
          const pipH = height * pipScale;
          const pipX = (activeClip.pip.x / 100) * width;
          const pipY = (activeClip.pip.y / 100) * height;
          applyFiltersToContext(ctx, activeClip.filters);
          ctx.drawImage(videoEl, pipX, pipY, pipW, pipH);
        } else if (trackIdx === 0) {
          // Main track: check for entry/exit transitions
          const timeInClip = currentTime - activeClip.startInTimeline;
          const transition = normalizeTransition(activeClip.transition);
          const inDuration = Math.min(transition.in.duration, activeClip.duration / 2);
          const outDuration = Math.min(transition.out.duration, activeClip.duration / 2);
          const isInTransition = transition.in.type !== 'none' && inDuration > 0 && timeInClip <= inDuration;
          const isOutTransition = transition.out.type !== 'none' && outDuration > 0 && timeInClip >= activeClip.duration - outDuration;

          // Find adjacent clips on the same track for transition blends.
          const clipsOnTrack = sortedClips.filter(c => c.trackIndex === 0);
          const activeIndex = clipsOnTrack.findIndex(c => c.id === activeClip.id);
          const prevClip = activeIndex > 0 ? clipsOnTrack[activeIndex - 1] : null;
          const nextClip = activeIndex >= 0 && activeIndex < clipsOnTrack.length - 1 ? clipsOnTrack[activeIndex + 1] : null;
          const prevAsset = prevClip ? assets.find(a => a.id === prevClip.assetId) : null;
          const nextAsset = nextClip ? assets.find(a => a.id === nextClip.assetId) : null;
          const prevVideoEl = prevAsset?.element as HTMLVideoElement | undefined;
          const nextVideoEl = nextAsset?.element as HTMLVideoElement | undefined;

          if (isInTransition && prevClip && prevVideoEl && prevVideoEl.readyState >= 2) {
            const progress = timeInClip / inDuration;
            renderTransition(ctx, videoEl, prevVideoEl, activeClip, prevClip, progress, width, height);
          } else if (isOutTransition) {
            const progress = (timeInClip - (activeClip.duration - outDuration)) / outDuration;
            if (nextClip && nextVideoEl && nextVideoEl.readyState >= 2 && transition.out.type === 'crossfade') {
              drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
              ctx.save();
              ctx.globalAlpha = clamp01(progress);
              drawVideoFrame(ctx, nextVideoEl, width, height, nextClip.filters, nextClip.transform);
              ctx.restore();
            } else {
              renderSingleClipWithEdgeTransition(ctx, videoEl, activeClip, transition.out, progress, width, height, 'out');
            }
          } else if (isInTransition) {
            renderSingleClipWithEdgeTransition(ctx, videoEl, activeClip, transition.in, timeInClip / inDuration, width, height, 'in');
          } else {
            drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
          }
        } else {
          // Overlay track without PiP configured: render full size with alpha
          ctx.globalAlpha = 0.85;
          drawVideoFrame(ctx, videoEl, width, height, activeClip.filters, activeClip.transform);
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      }
    }
  }

  // Text overlays always on top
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
