# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

The app uses browser history for navigation. Opening a module URL such as `/products` directly keeps that URL after login. In production, configure the web server to serve `index.html` for frontend routes while leaving API requests and static assets unchanged.

All signed-in users can view `/products/:id`. Administrators and managers can also create products at `/products/new` and edit them at `/products/:id/edit`.

## Screen layout

The light blue workspace uses a shared sidebar, compact tables and a desktop toolbar. At widths of 1350 px and above the toolbar links to stock, reports and the creation forms allowed for the current role. Narrower windows show the page title instead; the sidebar becomes a drawer at 800 px and below.

Desktop views target a 1920 × 1080 display at 100% zoom, with room for browser controls (1920 × 960 viewport). Lists use pagination, while longer workflows have URL-addressable sections (`?view=items`, `?view=add`, `?view=history`). Smaller windows keep normal scrolling so that content remains accessible.

The signed-in app footer shows the browser's local date and time and the remaining session time, updated every second. A warning appears during the last five minutes. The footer stays in normal document flow so it does not cover page content.

Warehouse screens and reports display timestamps in the browser's local time zone. API timestamps in `*AtUtc` fields are UTC even when the server omits `Z`. Explicit offsets are respected, and report date filters use local calendar days.

The sidebar links to `/reports`, where users choose from the reports allowed by their role. Report filters, results and the worker activity chart are separate sections. Pagination affects the preview only; exports still include every matching row.

After creating or editing a record, the app opens its details with a confirmation message. Adding a document or pallet item opens the items section; recording a pick opens its history. Units of measure also have a details page at `/units/:id`.

Administrators can open `/users/:id/edit?view=password` from another user's row or details. They can enter a temporary password or generate a 20-character one and copy it. Only confirming the reset changes the password.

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

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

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
