# Video Editor Application

Editor de video web de alto rendimiento, diseñado para Ubuntu desktop, que funciona 100% en el browser sin backend. Permite importar video/audio, componer clips en un timeline multi-pista, aplicar filtros y transiciones, y exportar el resultado en WebM/MP4.

**Stack**: Vite 5, React 18, TypeScript, HTML Canvas 2D, Web Audio API, MediaRecorder.

<!-- BEGIN:MANUAL -->
## Documentation Index

| Archivo | Contenido |
|---|---|
| [CLAUDE.md](./CLAUDE.md) | Comandos, arquitectura resumida, patrones clave, limitaciones |
| [.agents/docs/architecture.md](./.agents/docs/architecture.md) | Módulos, flujo de datos, pipeline de renderizado y exportación |
| [.agents/docs/conventions.md](./.agents/docs/conventions.md) | Nombrado, estructura, rendimiento, convenciones de estado |
| [.agents/docs/setup.md](./.agents/docs/setup.md) | Instalación, comandos npm, Docker, notas de desarrollo |
| [.agents/docs/adding-features.md](./.agents/docs/adding-features.md) | Guías para filtros, transiciones, pistas, extracción de componentes |

## Key Behavioral Rules

- **Resource Disposal**: Siempre liberar `URL.revokeObjectURL()` y llamar `.remove()` sobre elementos HTML media al borrar assets, para prevenir memory leaks.
- **Canvas Rendering**: `renderEditorFrame()` es pura — nunca modifica `videoEl.currentTime`. El seek es responsabilidad exclusiva de `syncMediaElements()`.
- **Audio Singleton**: Usar siempre el singleton `audioProcessor` exportado desde `src/utils/audioProcessor.ts`. No instanciar `AudioProcessor` directamente.
- **Cross-Tool Sync**: Actualizar la documentación en `.agents/docs/` cuando se hagan cambios estructurales al codebase.
<!-- END:MANUAL -->
