// Serverless proxy for the Anthropic Messages API.
// The API key NEVER reaches the browser — it lives in the ANTHROPIC_API_KEY
// environment variable on the server. The frontend posts the request body here
// (model, max_tokens, system, messages) and we forward it with the auth headers.
//
// This default export is the Vercel Node function signature. For Netlify, see
// the wrapper in netlify/functions/claude.js (created by the build, same logic).

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ type: "error", error: { message: "Method not allowed" } });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ type: "error", error: { message: "ANTHROPIC_API_KEY is not set on the server" } });
    return;
  }

  try {
    // req.body is already parsed JSON on Vercel; guard for string bodies too.
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (e) {
    res.status(500).json({ type: "error", error: { message: String((e && e.message) || e) } });
  }
}
