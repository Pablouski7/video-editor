# Setup y Comandos

## Requisitos

- Node.js 18+ (con npm)
- Navegador moderno con soporte de `MediaRecorder` y `Web Audio API` (Chrome/Edge recomendado)
- Docker + Docker Compose (opcional, para producción)

## Instalación local

> **IMPORTANTE:** `node_modules/` está vacío y no hay permisos para instalar paquetes localmente. Usar Docker (ver más abajo).

Si el entorno tiene npm disponible:

```bash
cd /home/pablo-herrera/apps/video-editor
npm install
npm run dev
```

La app queda disponible en `http://localhost:5173`. El servidor escucha en `0.0.0.0` (accesible desde la red local).

## Comandos disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo con HMR |
| `npm run build` | Compilación TypeScript + bundle Vite en `dist/` |
| `npm run preview` | Sirve el contenido de `dist/` en local |
| `npm run lint` | ESLint sobre todos los archivos `.ts` y `.tsx` |

## Docker

El proyecto incluye Dockerfile multi-stage y docker-compose:

```bash
docker compose up --build    # Build y arranque
docker compose up -d         # En background
docker compose down          # Detener
```

El contenedor sirve el build estático (Nginx u otro servidor configurado en Dockerfile).

## Variables de entorno

No hay variables de entorno requeridas. La app es 100% client-side — sin backend.

## Estructura de archivos importantes

```
index.html          # Entry point HTML con título y viewport
vite.config.ts      # Config Vite (plugin React, host 0.0.0.0)
tsconfig.json       # Config TypeScript estricto
src/main.tsx        # Mount de React a #root
src/App.tsx         # Componente orquestador (ensambla paneles de src/components/)
src/index.css       # Estilos globales y variables CSS
```

## Notas de desarrollo

- El HMR de Vite funciona bien para cambios en CSS y lógica simple.
- Cambios en `useVideoEditor.ts` que alteren el shape del estado pueden requerir recargar manualmente (el estado de clips no se persiste entre recargas).
- No hay persistencia de proyecto entre sesiones (estado en memoria). Guardar/cargar proyecto es una funcionalidad pendiente.
