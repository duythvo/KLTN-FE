# React + TypeScript + Vite + Multi-Environment Docker

KLTN Frontend: single source code, multiple deployment targets.

## Quick Start

```bash
npm install
npm run dev  # dev server: http://localhost:5173, /api proxies to localhost:8080
```

## Deployment

### Option A: Cloudflare (Test Environment)
- Build: `VITE_API_BASE_URL=https://api.rushcord.click npm run build`
- Deploy: push to main branch, Cloudflare automatically builds and deploys
- FE calls https://api.rushcord.click (domain-specific API)

### Option B: Docker (Server Trường / Production)
- **Image:** `duythvo/kltn-fe:latest` (built via GitHub Actions)
- **Run:** `docker run -p 8088:80 -e BACKEND_HOST=kltn-be-service kltn-fe:latest`
  - Container nginx on port 80 (host: 8088)
  - FE calls /api/* → nginx proxies to http://kltn-be-service:8080
  - Reverse proxy phía trước handles HTTPS + SSL
- **Env vars:**
  - `BACKEND_HOST` (default: "backend"): BE service hostname
  - `API_BASE_URL` (optional): Override API base (for edge cases)

### Original Template

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
