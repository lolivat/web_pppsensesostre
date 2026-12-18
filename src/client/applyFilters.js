// Source-tree shim so that `import ... from './applyFilters.js'` in app.js resolves when app.js is
// imported from src/client (unit tests). In dist/ this file is overwritten by the real module:
// src/render/staticAssets.js copies src/client/*.js first and then src/domain/applyFilters.js to
// dist/applyFilters.js.
export * from '../domain/applyFilters.js';
