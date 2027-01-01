import { SITE_URL } from "@/lib/site";

const DESCRIPTION =
  "API reference for the FuzzLoad web app: service health and a server-side HTTP prober that turns measured latency into adaptive load balancing weights.";

const HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API Docs | FuzzLoad</title>
    <meta name="description" content="${DESCRIPTION}" />
    <link rel="canonical" href="${SITE_URL}/api-docs" />
    <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  </head>
  <body>
    <noscript>
      <h1>FuzzLoad API</h1>
      <p>${DESCRIPTION}</p>
      <h2>GET /api/health</h2>
      <p>Returns the status and uptime of the web app as JSON.</p>
      <h2>POST /api/probe</h2>
      <p>Sends up to 10 GET requests to each of up to 8 public URLs and returns latency percentiles and routing weights. Private and loopback addresses are blocked.</p>
      <p><a href="/api/openapi.json">OpenAPI description</a> · <a href="/">Home</a></p>
    </noscript>
    <script
      id="api-reference"
      data-url="/api/openapi.json"
      data-configuration='{"theme":"default","darkMode":true,"layout":"modern"}'
    ></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.89.0"></script>
  </body>
</html>`;

export function GET() {
  return new Response(HTML, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
