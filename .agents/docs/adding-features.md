# Guía para añadir funcionalidades

## Estructura del proyecto

```
src/
  App.tsx                    # Orquestador — conecta paneles con useVideoEditor
  components/                # Paneles y modales UI
    InspectorPanel.tsx       # Propiedades del clip seleccionado
    TimelinePanel.tsx        # Timeline multi-pista
    MediaSidebar.tsx         # Panel lateral de assets
    ExportModal.tsx / ExportSettingsModal.tsx
    AssetPreviewModal.tsx / ContextMenu.tsx
  hooks/useVideoEditor.ts    # Lógica de estado — añadir acciones aquí
  types/editor.ts            # Tipos — extender interfaces aquí
  utils/
    audioProcessor.ts        # Lógica Web Audio API
    thumbnailGenerator.ts    # Miniaturas de video
    videoProcessor.ts        # Renderizado canvas
    videoExporter.ts         # Pipeline de exportación
    waveformGenerator.ts     # Datos de forma de onda
```

---

## Añadir un nuevo tipo de filtro de video

1. **Tipo**: Añadir el campo a `VideoFilters` en `src/types/editor.ts`.
2. **Render**: Actualizar `applyFiltersToContext()` en `src/utils/videoProcessor.ts` para incluir el filtro CSS.
3. **UI**: Añadir una tarjeta/slider en el tab `Efectos` de `src/components/MediaSidebar.tsx`; los ajustes finos básicos siguen disponibles en `InspectorPanel.tsx`.
4. **Default**: Añadir el valor por defecto en `DEFAULT_FILTERS` en `src/hooks/useVideoEditor.ts`.

---

## Añadir una nueva transición

1. **Tipo**: Añadir el valor a `TransitionType` en `src/types/editor.ts`.
2. **Render**: Añadir el bloque `else if (transType === '...')` en `renderEditorFrame()` en `src/utils/videoProcessor.ts`.
3. **UI**: Añadir la tarjeta en el tab `Transiciones` de `src/components/MediaSidebar.tsx`. Las transiciones se aplican por borde (`in`/`out`) y el slider vive bajo la tarjeta activa.

---

## Añadir una nueva acción al timeline (clip)

1. **Tipo**: Actualizar la interface del clip en `src/types/editor.ts` si hay nuevos campos.
2. **Hook**: Añadir la función de modificación en `useVideoEditor.ts` y exportarla desde el hook. Llamar `captureSnapshot()` antes de la mutación para que undo/redo funcione.
3. **UI**: Conectar la función al control de UI correspondiente en el componente relevante de `src/components/`.

---

## Añadir una nueva pista al timeline

El timeline soporta actualmente video/imagen, audio y texto como grupos multi-pista via `trackIndex`. Las imágenes se tratan como `VideoClip` con `clipType: 'image'`.

Para añadir una pista de tipo completamente nuevo:
1. Crear el tipo en `src/types/editor.ts` (similar a `TextOverlay`).
2. Añadir estado + CRUD en `useVideoEditor.ts` (`useState`, acciones). Incluir `captureSnapshot()` antes de mutaciones.
3. Renderizar en `renderEditorFrame()` en `videoProcessor.ts`.
4. Añadir la pista visual en `src/components/TimelinePanel.tsx`.

---

## Extraer un componente de `App.tsx`

`App.tsx` (~473 líneas) ya tiene los paneles principales extraídos en `src/components/`. Si se extrae lógica adicional:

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


## Compatibilidad de transiciones

`VideoClip.transition` debe escribirse como `{ in: { type, duration }, out: { type, duration } }`. Si se lee un proyecto antiguo con `{ type, duration }`, usar `normalizeTransition()` para tratarlo como transición de entrada y salida `none`.
