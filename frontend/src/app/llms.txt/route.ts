import { GITHUB_URL, SITE_URL } from "@/lib/site";

const LLMS_TXT = `# FuzzLoad

> Adaptive web server load balancing using genetic programming and neuro-fuzzy control: a lock-free Go reverse proxy and SDK with an optional Python control plane.

## Key Pages

- [Home](${SITE_URL}/): Architecture summary, quick start snippets, and the modelled policy comparison.
- [Cluster Console](${SITE_URL}/dashboard): Interactive 4-node cluster with fault injection and five routing policies.
- [HTTP Prober](${SITE_URL}/playground): Measures public URLs and generates gateway configuration.
- [How It Works](${SITE_URL}/how-it-works): ANFIS, ART and BAM, genetic programming, and the Go data plane.
- [API Docs](${SITE_URL}/api-docs): OpenAPI reference for the web API.
- [Privacy Policy](${SITE_URL}/privacy): Data handling and contact details.
- [Terms of Use](${SITE_URL}/terms): Usage terms and open-source licensing.

## Source & Author

- [GitHub Repository](${GITHUB_URL}): Source code, architecture docs, and issue tracker.
- [Go SDK](https://pkg.go.dev/github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload): Package documentation.
- [Author — Tanish Poddar](https://tanisheesh.in): Portfolio and contact (hi@tanisheesh.in).
- [Sponsor](https://github.com/sponsors/tanisheesh): Support ongoing open-source maintenance.
`;

export function GET() {
  return new Response(LLMS_TXT, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
