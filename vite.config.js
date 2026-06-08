import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In production (Vercel/Netlify) /api/claude is served by the serverless function.
// In local `npm run dev`, Vite has no functions runtime, so we proxy /api to a
// tiny local server you can run with `node api/dev-server.js` on port 8787.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8787",
        changeOrigin: true,
      },
    },
  },
});
