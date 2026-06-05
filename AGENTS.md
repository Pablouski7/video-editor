# Video Editor Application

A high-performance, web-based video editing application tailored for Ubuntu desktop environments, focusing on speed and hardware acceleration via WebCodecs and modern web APIs.

**Stack**: Vite, React, TypeScript, HTML Canvas, WebCodecs API.

<!-- BEGIN:MANUAL -->
## Documentation Index

- [CLAUDE.md](file:///home/pablo-herrera/Documents/antigravity/jolly-noether/CLAUDE.md) - Project command reference (if created)
- [Architecture Guide](file:///home/pablo-herrera/Documents/antigravity/jolly-noether/.agents/docs/architecture.md) - Technical structure and data flow
- [Coding Conventions](file:///home/pablo-herrera/Documents/antigravity/jolly-noether/.agents/docs/conventions.md) - Code style and rules
- [Setup and Commands](file:///home/pablo-herrera/Documents/antigravity/jolly-noether/.agents/docs/setup.md) - Running the project locally
- [Adding Features](file:///home/pablo-herrera/Documents/antigravity/jolly-noether/.agents/docs/adding-features.md) - Guide for extensions

## Key Behavioral Rules

- **Resource Disposal**: Always close and dispose of WebCodecs frames and handles promptly to prevent browser crashes/leaks.
- **Canvas Rendering**: Keep canvas updates throttled and optimized.
- **Cross-Tool Sync**: Keep documentation updated as features are built.
<!-- END:MANUAL -->
