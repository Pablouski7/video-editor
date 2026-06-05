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
  App.tsx                   # UI completa: panel de assets, preview canvas, timeline, inspector
  hooks/useVideoEditor.ts   # Estado global: clips, playback, zoom, selección
  types/editor.ts           # Tipos compartidos: MediaAsset, VideoClip, AudioClip, TextOverlay
  utils/
    audioProcessor.ts       # Singleton Web Audio API (mezcla, volumen, fades)
    videoProcessor.ts       # renderEditorFrame() — dibuja un frame en canvas
    videoExporter.ts        # Exporta el proyecto via MediaRecorder + canvas.captureStream()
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
- No hay `src/components/` — todo está en `App.tsx` (monolito de ~1300 líneas).
- FFmpeg.wasm y WebCodecs están listados en arquitectura pero NO están implementados; el pipeline actual usa canvas + MediaRecorder.
