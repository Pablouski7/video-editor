# Video Editor — Referencia rápida

## Comandos

> **IMPORTANTE:** `node_modules/` está vacío y no hay permisos para instalar paquetes localmente.
> **Todos los comandos deben ejecutarse dentro del contenedor Docker.**

```bash
# Levantar el contenedor (expone el servidor de desarrollo en el puerto mapeado)
docker compose up --build

# Ejecutar comandos dentro del contenedor en ejecución
docker compose exec app npm run build
docker compose exec app npm run lint
docker compose exec app npx tsc --noEmit   # type-check sin emitir

# Detener el contenedor
docker compose down
```

Los scripts de npm están disponibles solo dentro del contenedor:
- `npm run dev`     — servidor de desarrollo (puerto 5173, host 0.0.0.0)
- `npm run build`   — build de producción (tsc + vite build)
- `npm run preview` — previsualizar el build de producción
- `npm run lint`    — ESLint sobre .ts/.tsx

## Arquitectura resumida

```
src/
  App.tsx                          # Orquestador (~473 líneas): ensambla los paneles
  components/
    AssetPreviewModal.tsx          # Modal de previsualización de assets
    ContextMenu.tsx                # Menú contextual del timeline
    ExportModal.tsx                # Modal de exportación
    ExportSettingsModal.tsx        # Modal de configuración de export
    InspectorPanel.tsx             # Inspector de propiedades del clip seleccionado
    MediaSidebar.tsx               # Panel lateral de assets/efectos/transiciones
    TimelinePanel.tsx              # Timeline multi-pista con drag-and-drop
  hooks/useVideoEditor.ts          # Estado global: clips, playback, undo/redo, marcadores
  types/editor.ts                  # Tipos compartidos: MediaAsset, VideoClip, AudioClip, TextOverlay, ClipTransform, TimelineMarker
  utils/
    audioProcessor.ts              # Singleton Web Audio API (mezcla, volumen, fades)
    thumbnailGenerator.ts          # Genera miniaturas JPEG para clips de video
    videoProcessor.ts              # renderEditorFrame() — dibuja un frame en canvas
    videoExporter.ts               # Exporta el proyecto via MediaRecorder + canvas.captureStream()
    waveformGenerator.ts           # Genera datos de forma de onda para clips de audio
```

## Flujo de datos clave

1. El usuario importa archivos → `addAsset()` crea `MediaAsset` con `HTMLVideoElement`/`HTMLAudioElement` cacheado.
2. Drag al timeline → `addVideoClip()` / `addAudioClip()` crea clips con `startInTimeline`.
3. Play → `useVideoEditor` ejecuta RAF loop: llama `syncMediaElements()` + `renderEditorFrame()` cada frame.
4. Export → `exportVideoProject()` usa `canvas.captureStream()` + `MediaRecorder` en tiempo real.

## Patrones importantes

- `audioProcessor` es un singleton — no instanciar directamente.
- `renderEditorFrame()` es pura: nunca modifica `videoEl.currentTime` (eso lo hace `syncMediaElements`).
- El timeline tiene un mínimo de 120 s y crece automáticamente cuando el contenido lo supera.
- El zoom está en píxeles por segundo (min 15, max 300).

## Limitaciones conocidas

- Export en tiempo real (MediaRecorder): no más rápido que 1× velocidad.
- No hay CI ni tests automatizados.
- `App.tsx` es el orquestador (~473 líneas); la UI está repartida en `src/components/`.
- FFmpeg.wasm y WebCodecs están listados en arquitectura pero NO están implementados; el pipeline actual usa canvas + MediaRecorder.
