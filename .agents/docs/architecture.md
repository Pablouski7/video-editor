# Architecture

This project is a high-performance web-based video editor tailored for Ubuntu users, leveraging browser capabilities (like WebCodecs, WebAssembly, FFmpeg.wasm, and Canvas) to run editing operations directly in the browser with maximum speed and minimum overhead.

## Core Technologies
- **Vite + React / TypeScript**: For building a responsive, modular UI.
- **WebCodecs API**: For hardware-accelerated video decoding and encoding inside the browser.
- **FFmpeg.wasm**: For complex muxing, demuxing, and fallback encoding.
- **HTML Canvas**: For rendering real-time previews, applying filters, and rendering transitions.
