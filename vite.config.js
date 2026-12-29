import { defineConfig } from 'vite';

// Every page of the site. Add a line here for each new gallery page.
export default defineConfig({
  build: { rollupOptions: { input: { home: 'index.html', designs: 'gallery/designs/index.html', projects: 'gallery/projects/index.html' } } },
});
