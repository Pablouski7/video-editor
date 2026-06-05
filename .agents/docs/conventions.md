# Convenciones de código

## Nombrado

| Tipo | Convención | Ejemplo |
|---|---|---|
| Componentes React | PascalCase | `App.tsx` |
| Hooks | camelCase con prefijo `use` | `useVideoEditor.ts` |
| Utilidades | camelCase | `audioProcessor.ts`, `videoProcessor.ts` |
| Tipos/interfaces | PascalCase | `MediaAsset`, `VideoClip` |
| IDs de clips | prefijo descriptivo + random | `clip_abc123`, `audio_xyz`, `text_def` |

## Lenguaje

- TypeScript en todo el código lógico (sin `any` excepto en tipos de browser legacy).
- Español en texto de UI (`'EDITAR TEXTO'`, labels, mensajes de error visibles al usuario).
- Inglés en nombres de variables, funciones, tipos, y comentarios de código.

## Estructura de componentes

- `src/App.tsx` es el orquestador; los paneles están en `src/components/`.
- Componentes visuales extraídos → `src/components/NombreComponente.tsx`.
- Si se extrae lógica con estado → `src/hooks/useNombreHook.ts`.
- Si se extrae lógica de processing/rendering → `src/utils/nombreUtil.ts`.

## Estado y efectos

- El estado global del editor vive en `useVideoEditor`. No usar Context ni stores externos.
- Las funciones de la RAF loop deben leer de refs (no de estado React) para evitar closures obsoletos.
- Sync de estado React en el RAF loop: máximo ~12 fps (throttle 80 ms) para no saturar el renderer.

## Rendimiento

- `renderEditorFrame()` es pura — nunca modifica elementos media. Solo dibuja.
- Buscar/sincronizar `videoEl.currentTime` es exclusivo de `syncMediaElements()`.
- Umbral de drift para seek: 0.5 s durante reproducción, 0.05 s en pausa.
- Disponer elementos HTMLVideo/Audio con `URL.revokeObjectURL()` y `.remove()` al borrar assets.

## Audio

- `audioProcessor` es un singleton exportado — nunca instanciar `AudioProcessor` directamente.
- Inicializar con `audioProcessor.init()` solo tras interacción del usuario (política de autoplay).
- Conectar cada clip a Web Audio API con `connectElement(clipId, element)` antes de reproducir.

## Exportación

- La exportación es en tiempo real (1× velocidad) — no prometer velocidades mayores en la UI.
- Siempre verificar `MediaRecorder.isTypeSupported()` y ofrecer fallback.

## Git y PRs

- Commits en inglés, descriptivos del "por qué" más que del "qué".
- No hay CI — correr `npm run lint` y `npm run build` antes de hacer PR.
