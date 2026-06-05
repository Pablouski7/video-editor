# Guía para añadir funcionalidades

## Estructura del proyecto

```
src/
  App.tsx                    # UI — añadir controles visuales aquí
  hooks/useVideoEditor.ts    # Lógica de estado — añadir acciones aquí
  types/editor.ts            # Tipos — extender interfaces aquí
  utils/
    audioProcessor.ts        # Lógica Web Audio API
    videoProcessor.ts        # Renderizado canvas
    videoExporter.ts         # Pipeline de exportación
```

No existe `src/components/` — si el componente a añadir es complejo, considerar extraer el archivo primero.

---

## Añadir un nuevo tipo de filtro de video

1. **Tipo**: Añadir el campo a `VideoFilters` en `src/types/editor.ts`.
2. **Render**: Actualizar `applyFiltersToContext()` en `src/utils/videoProcessor.ts` para incluir el filtro CSS.
3. **UI**: Añadir un control slider en el inspector de `App.tsx` (sección de filtros del clip seleccionado).
4. **Default**: Añadir el valor por defecto en `DEFAULT_FILTERS` en `src/hooks/useVideoEditor.ts`.

---

## Añadir una nueva transición

1. **Tipo**: Añadir el valor a `TransitionType` en `src/types/editor.ts`.
2. **Render**: Añadir el bloque `else if (transType === '...')` en `renderEditorFrame()` en `src/utils/videoProcessor.ts`.
3. **UI**: Añadir la opción en el selector de transiciones del inspector en `App.tsx`.

---

## Añadir una nueva acción al timeline (clip)

1. **Tipo**: Actualizar la interface del clip en `src/types/editor.ts` si hay nuevos campos.
2. **Hook**: Añadir la función de modificación en `useVideoEditor.ts` y exportarla desde el hook.
3. **UI**: Conectar la función al control de UI correspondiente en `App.tsx`.

---

## Añadir una nueva pista al timeline

El timeline soporta actualmente tres pistas: video, audio, y texto.

Para añadir una nueva (p.ej. imágenes estáticas):
1. Crear el tipo en `src/types/editor.ts` (similar a `TextOverlay`).
2. Añadir estado + CRUD en `useVideoEditor.ts` (`useState`, acciones).
3. Renderizar en `renderEditorFrame()` en `videoProcessor.ts`.
4. Añadir la pista visual en la sección de timeline de `App.tsx`.

---

## Extraer un componente de `App.tsx`

`App.tsx` es actualmente un monolito (~1300 líneas). Si se extrae lógica:

- Componentes visuales → `src/components/NombreComponente.tsx`
- Lógica con estado → `src/hooks/useNombreHook.ts`
- Utilidades puras → `src/utils/nombreUtil.ts`

El componente extraído recibe como props los valores y callbacks que necesita de `useVideoEditor`.

---

## Persistencia del proyecto (no implementada)

Para añadir guardar/cargar proyecto:
- Los clips y overlays son serializables a JSON (sin los `HTMLElement`).
- Los assets (`MediaAsset`) necesitan que el usuario re-importe los archivos (el `File` object no es serializable).
- Patrón sugerido: guardar el JSON del proyecto, pedir al usuario que re-importe los archivos, y cruzar por nombre (`asset.name`).

---

## Añadir audio processing (Web Audio API)

Toda la lógica de audio pasa por `audioProcessor` (singleton en `src/utils/audioProcessor.ts`).

- Para añadir efectos de audio (EQ, compresión, reverb): insertar `AudioNode`s en el grafo entre `GainNode` y `masterGain`.
- Para añadir un nuevo canal de mezcla: extender el `Map` de sources/gainNodes.
