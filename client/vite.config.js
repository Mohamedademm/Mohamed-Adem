import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // T6.1 : le manifeste donne les chunks a precharger par route ; ssr.noExternal : le bundle serveur (dossier temporaire) est autonome.
  build: { manifest: true },
  ssr: { noExternal: true },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } },
  },
});
