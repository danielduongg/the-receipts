// Netlify Functions variant of the Anthropic proxy. Same idea as api/claude.js
// but with the Netlify handler signature. A redirect in netlify.toml maps
// /api/claude -> /.netlify/functions/claude so the frontend code is identical.

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ type: "error", error: { message: "Method not allowed" } }) };
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ type: "error", error: { message: "ANTHROPIC_API_KEY is not set on the server" } }) };
  }
  try {
    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: event.body || "{}",
    });
    const text = await upstream.text();
    return { statusCode: upstream.status, headers: { "content-type": "application/json" }, body: text };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ type: "error", error: { message: String((e && e.message) || e) } }) };
  }
}
