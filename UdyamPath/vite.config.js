import { loadEnv } from 'vite';

// Runs the Vercel functions in /api during "npm run dev"
function localApi() {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, server.config.root, ''));
      server.middlewares.use('/api', async (req, res) => {
        try {
          const name = req.url.split('?')[0].slice(1);
          if (!/^[a-z]+$/.test(name)) throw new Error('Unknown route');
          let raw = '';
          req.setEncoding('utf8');
          for await (const chunk of req) raw += chunk;
          req.body = raw ? JSON.parse(raw) : {};
          res.status = code => { res.statusCode = code; return res; };
          res.json = data => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); };
          const { default: handler } = await server.ssrLoadModule(`/api/${name}.js`);
          await handler(req, res);
        } catch (err) {
          console.error(err);
          res.statusCode = 500;
          res.end('API error');
        }
      });
    }
  };
}
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [localApi(), react()],
})
