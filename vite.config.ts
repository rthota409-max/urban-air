import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localApiProxyPlugin(): Plugin {
  return {
    name: 'local-api-gemini-proxy',
    configureServer(server) {
      server.middlewares.use('/api/gemini', async (req, res) => {
        if (!process.env.GEMINI_API_KEY) {
          const env = loadEnv('development', process.cwd(), '');
          process.env.GEMINI_API_KEY =
            env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '';
        }

        try {
          const mod = await import('./api/gemini.js');
          const resCompat = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return resCompat;
            },
            json(data: unknown) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify(data));
              return resCompat;
            },
          });
          await mod.default(req, resCompat);
        } catch {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Local API proxy error.' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiProxyPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/leaflet')) return 'leaflet';
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/')
          ) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/lucide-react')) return 'icons';
        },
      },
    },
  },
});
