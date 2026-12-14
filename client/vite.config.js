import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  // T6.1 : le manifeste donne les chunks a precharger par route ; ssr.noExternal : le bundle serveur (dossier temporaire) est autonome.
  // T8.5 : react/react-dom/router/scheduler dans un chunk vendor stable (hash inchange entre deploiements si les versions ne bougent pas).
  build: {
    manifest: true,
    rollupOptions: {
      output: {
        // Le bundle serveur (SSR, inlineDynamicImports) n'accepte pas manualChunks.
        manualChunks: isSsrBuild ? undefined : (id) => {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'vendor-react';
          return undefined;
        },
      },
    },
  },
  ssr: { noExternal: true },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } },
  },
}));
