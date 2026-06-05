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

### `src/App.tsx` (~473 líneas)
Componente orquestador: ensambla los paneles y pasa estado/callbacks hacia abajo.

### `src/components/`
Componentes extraídos de `App.tsx`:

| Archivo | Responsabilidad |
|---|---|
| `AssetPreviewModal.tsx` | Modal de previsualización de assets antes de añadir al timeline |
| `ContextMenu.tsx` | Menú contextual del timeline (split, delete, ripple delete) |
| `ExportModal.tsx` | Modal de exportación con progress bar |
| `ExportSettingsModal.tsx` | Modal de configuración de export (resolución, FPS, formato) |
| `InspectorPanel.tsx` | Inspector de propiedades del clip/overlay seleccionado |
| `MediaSidebar.tsx` | Panel lateral: lista de assets, tabs Media/Effects/Transitions |
| `TimelinePanel.tsx` | Timeline multi-pista con drag-and-drop, marcadores y waveforms |

### `src/hooks/useVideoEditor.ts`
Estado global del editor. Exporta:

| Función | Qué hace |
|---|---|
| `addAsset(file)` | Crea `MediaAsset` (video, audio o imagen) con elemento HTML cacheado |
| `deleteAsset(id)` | Elimina asset y libera `URL.revokeObjectURL()` |
| `addVideoClip(assetId, options?)` | Añade clip al timeline en el playhead o en `{ startInTimeline, trackIndex }` para drops precisos |
| `updateVideoClip(id, changes)` | Actualiza campos de un clip de video |
| `splitVideoClip(clipId, time)` | Divide un clip en dos en el punto indicado |
| `addAudioClip(assetId, options?)` | Añade clip de audio en el playhead o en `{ startInTimeline, trackIndex }` |
| `updateAudioClip(id, changes)` | Actualiza campos de un clip de audio |
| `addTextOverlay(options?)` | Añade un text overlay de 3 s por defecto, opcionalmente en una pista concreta |
| `updateTextOverlay(id, changes)` | Actualiza campos de un text overlay |
| `deleteClip(id, type)` | Elimina clip de video/audio/texto |
| `deleteClipRipple(id, type)` | Elimina clip y desplaza a la izquierda todos los clips posteriores |
| `togglePlay()` | Play/pausa — dispara el RAF loop |
| `seek(time)` | Mueve el playhead y sincroniza todos los elementos media |
| `setZoom(pxPerSec)` | Ajusta el zoom del timeline (min 15, max 300 px/s) |
| `selectElement(id, type)` | Selecciona un clip/overlay para el inspector |
| `addMarker(time)` | Añade un marcador en la posición indicada |
| `removeMarker(id)` | Elimina un marcador |
| `clearTimeline()` | Destruye todos los assets y resetea el estado |
| `undo()` | Deshace la última acción (historial de snapshots) |
| `redo()` | Rehace la acción deshecha |
| `captureSnapshot()` | Captura el estado actual para el historial de undo/redo |

**RAF loop** (`playLoop`): corre en `requestAnimationFrame`, llama a `syncMediaElements()` + `renderEditorFrame()` cada frame. El estado React de `currentTime` se sincroniza a ~12 fps (throttle de 80 ms) para no saturar el renderer.

### `src/types/editor.ts`
Tipos canónicos del proyecto:

- `MediaAsset` — archivo importado (`'video' | 'audio' | 'image'`) + elemento HTML cacheado; incluye `waveformData` y `thumbnails`
- `VideoFilters` — brightness/contrast/saturation/grayscale/sepia/invert/blur
- `ClipTransform` — crop/pan/zoom (cropX/Y/W/H, panX/Y, scale); `DEFAULT_TRANSFORM` exportado
- `TransitionType` — `'none' | 'fade-black' | 'crossfade' | 'slide-left' | 'zoom-in' | 'wipe-right' | 'push-up'`
- `VideoClip` — segmento en el timeline; incluye `trackIndex`, `clipType` (`'video'|'image'`), `transform`, `pip` (para Picture-in-Picture) y `transition.in/out`
- `AudioClip` — segmento de audio en el timeline; incluye `trackIndex` para multicapa
- `TextOverlay` — texto superpuesto con posición, estilo y `trackIndex` para multicapa
- `EditorSnapshot` — snapshot completo del estado para undo/redo
- `TimelineMarker` — marcador en el timeline (`id`, `time`)
- `TimelineState` — playhead, duración, zoom, selección, `markers`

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

Transiciones implementadas: `fade-black`, `crossfade`, `slide-left`, `zoom-in`, `wipe-right`, `push-up`. `VideoClip.transition` usa bordes `in`/`out`; proyectos antiguos con `{ type, duration }` se normalizan como entrada.

### `src/utils/thumbnailGenerator.ts`
Genera miniaturas JPEG (data URLs) de clips de video para mostrar en el timeline. Se invoca al importar assets de video.

### `src/utils/waveformGenerator.ts`
Genera datos de forma de onda (`Float32Array`) para assets de audio. Se invoca al importar assets de audio y se almacena en `MediaAsset.waveformData`.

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
addVideoClip() → VideoClip { startInTimeline, startInMedia, duration, filters, transition: { in, out }, trackIndex }
    ↓
RAF loop (isPlaying=true)
    ├── syncMediaElements() — busca clip activo y sincroniza videoEl.currentTime
    └── renderEditorFrame() — dibuja canvas con filtros y transiciones
    ↓
exportVideoProject() — MediaRecorder graba canvas + audio en tiempo real
```

## Gestión de duración del timeline

El timeline siempre tiene mínimo 120 s. Cuando los clips se extienden más allá de la ventana actual, el timeline crece automáticamente (`Math.max(MIN_TIMELINE_DURATION, Math.ceil(contentEnd + 30))`).


## Timeline y drops

El panel multimedia emite drag data `application/x-veloedit-asset`. `TimelinePanel` calcula `startInTimeline` por posición X y `trackIndex` por la fila bajo el cursor. Video e imagen caen solo en filas de video/overlay; audio cae en filas de audio. Cada grupo de pistas muestra las filas usadas más una fila vacía para crear nuevas capas.

El preview canvas permite arrastre directo del elemento seleccionado: textos actualizan `x/y`; clips de video en overlay actualizan `pip.x/y`; clips de video principales actualizan `transform.panX/panY`.
