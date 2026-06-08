// Local-only dev server for `npm run dev`. Production uses /api/claude.js on
// Vercel (or netlify/functions/claude.js on Netlify) instead of this file.
//
// Run it in a second terminal:   ANTHROPIC_API_KEY=sk-ant-... node api/dev-server.js
// Then in another:               npm run dev
//
// Vite proxies /api -> http://localhost:8787 (see vite.config.js).

import http from "node:http";

const PORT = 8787;
const apiKey = process.env.ANTHROPIC_API_KEY;

if (!apiKey) {
  console.warn("\n⚠  ANTHROPIC_API_KEY is not set. Start with:\n   ANTHROPIC_API_KEY=sk-ant-... node api/dev-server.js\n");
}

const server = http.createServer((req, res) => {
  if (req.method !== "POST" || !req.url.startsWith("/api/claude")) {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ type: "error", error: { message: "Not found" } }));
    return;
  }
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", async () => {
    try {
      const upstream = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey || "",
          "anthropic-version": "2023-06-01",
        },
        body: raw || "{}",
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, { "content-type": "application/json" });
      res.end(text);
    } catch (e) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ type: "error", error: { message: String((e && e.message) || e) } }));
    }
  });
});

server.listen(PORT, () => console.log(`▶ dev API proxy on http://localhost:${PORT}`));
