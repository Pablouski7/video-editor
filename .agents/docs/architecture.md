# Arquitectura

Editor de video web de alto rendimiento para Ubuntu, que usa APIs de browser modernas (Web Audio API, Canvas 2D, MediaRecorder) para operar sin backend.

> **Nota**: WebCodecs y FFmpeg.wasm aparecen en la visión de producto pero **no están implementados** en el código actual. El pipeline real usa `canvas.captureStream()` + `MediaRecorder`.

## Stack tecnológico real

| Capa | Tecnología |
|---|---|
| UI | React 18 + TypeScript, Vite 5, Lucide icons |
| Renderizado | HTML Canvas 2D (`renderEditorFrame`) |
| Audio | Web Audio API (`AudioContext`, `GainNode`, `MediaElementSource`) |
| Exportación | `canvas.captureStream()` + `MediaRecorder` |
| Estilos | CSS global (`index.css`) — sin Tailwind ni CSS-in-JS |

## Módulos

### `src/App.tsx` (~1300 líneas)
Componente raíz que contiene toda la UI:
- Panel lateral izquierdo: lista de assets importados, tabs (Media / Effects / Transitions)
- Preview central: `<canvas>` de renderizado + controles de reproducción
- Inspector derecho: edición de propiedades del clip/overlay seleccionado
- Timeline inferior: pistas de video, audio y texto con drag-and-drop

### `src/hooks/useVideoEditor.ts`
Estado global del editor. Exporta:

| Función | Qué hace |
|---|---|
| `addAsset(file)` | Crea `MediaAsset` con `HTMLVideoElement`/`HTMLAudioElement` cacheado |
| `addVideoClip(assetId)` | Añade clip al timeline en la posición del playhead |
| `splitVideoClip(clipId, time)` | Divide un clip en dos en el punto indicado |
| `addAudioClip(assetId)` | Añade clip de audio al timeline |
| `addTextOverlay()` | Añade un text overlay de 3 s por defecto |
| `togglePlay()` | Play/pausa — dispara el RAF loop |
| `seek(time)` | Mueve el playhead y sincroniza todos los elementos media |
| `deleteClip(id, type)` | Elimina clip de video/audio/texto |
| `clearTimeline()` | Destruye todos los assets y resetea el estado |

**RAF loop** (`playLoop`): corre en `requestAnimationFrame`, llama a `syncMediaElements()` + `renderEditorFrame()` cada frame. El estado React de `currentTime` se sincroniza a ~12 fps (throttle de 80 ms) para no saturar el renderer.

### `src/types/editor.ts`
Tipos canónicos del proyecto:

- `MediaAsset` — archivo importado + elemento HTML cacheado
- `VideoClip` — segmento de video en el timeline (con `startInTimeline`, `startInMedia`, `filters`, `transition`)
- `AudioClip` — segmento de audio en el timeline
- `TextOverlay` — texto superpuesto con posición y estilo
- `TimelineState` — playhead, duración, zoom, selección
- `VideoFilters` — brightness/contrast/saturation/grayscale/sepia/invert/blur

### `src/utils/audioProcessor.ts`
Singleton `AudioProcessor`. Gestiona un grafo Web Audio API:

```
MediaElementSource → GainNode (por clip) → masterGain → AudioContext.destination
                                                        → MediaStreamAudioDestinationNode (para export)
```

Métodos clave: `connectElement`, `setVolume`, `applyFade`, `getExportDestination`, `destroy`.

### `src/utils/videoProcessor.ts`
Funciones puras de renderizado canvas:

- `renderEditorFrame(canvas, time, clips, assets, textOverlays)` — función principal; nunca toca `videoEl.currentTime`
- `drawVideoFrame(ctx, videoEl, w, h, filters)` — dibuja un frame con CSS filters
- `applyFiltersToContext(ctx, filters)` — convierte `VideoFilters` a string CSS filter

Transiciones implementadas: `fade-black`, `crossfade`, `slide-left`.

### `src/utils/videoExporter.ts`
`exportVideoProject(options)` — exporta el proyecto en tiempo real:
1. Usa `canvas.captureStream(fps)` para capturar video
2. Usa `audioProcessor.getExportDestination()` para capturar audio
3. Los combina en un `MediaStream` y lo graba con `MediaRecorder`
4. Formatos soportados (en orden de preferencia): `video/webm;codecs=vp9,opus`, `video/webm;codecs=vp8,opus`, `video/webm`, `video/mp4`

## Flujo de datos

```
File drop/select
    ↓
addAsset() → MediaAsset { element: HTMLVideoElement | HTMLAudioElement }
    ↓
addVideoClip() → VideoClip { startInTimeline, startInMedia, duration, filters, transition }
    ↓
RAF loop (isPlaying=true)
    ├── syncMediaElements() — busca clip activo y sincroniza videoEl.currentTime
    └── renderEditorFrame() — dibuja canvas con filtros y transiciones
    ↓
exportVideoProject() — MediaRecorder graba canvas + audio en tiempo real
```

## Gestión de duración del timeline

El timeline siempre tiene mínimo 120 s. Cuando los clips se extienden más allá de la ventana actual, el timeline crece automáticamente (`Math.max(MIN_TIMELINE_DURATION, Math.ceil(contentEnd + 30))`).
