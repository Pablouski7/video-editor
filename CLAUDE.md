# Video Editor — Referencia rápida

## Comandos

```bash
npm run dev       # Servidor de desarrollo (puerto 5173, expuesto en 0.0.0.0)
npm run build     # Build de producción (tsc + vite build)
npm run preview   # Previsualizar el build de producción
npm run lint      # ESLint sobre .ts/.tsx
```

### Docker

```bash
docker compose up --build   # Levanta la app en contenedor
docker compose down         # Detiene y elimina el contenedor
```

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
