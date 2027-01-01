import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { isDisallowedIP, resolveAndValidateTarget } from "../../src/lib/probe-guard.ts";
import { pinnedHttpGet } from "../../src/lib/probe-http.ts";
import { parseProbeRequest } from "../../src/lib/probe-request.ts";

const target = { id: "a", name: "A", url: "https://example.com", cores: 2 };

async function withServer(handler: http.RequestListener, run: (port: number) => Promise<void>) {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run((server.address() as AddressInfo).port);
  } finally {
    server.close();
  }
}

test("pinned GET reaches the pinned address for a hostname that DNS cannot resolve", async () => {
  await withServer(
    (req, res) => res.end(`host=${req.headers.host}`),
    async (port) => {
      const parsed = new URL(`http://pinned.invalid:${port}/health?x=1`);
      const response = await pinnedHttpGet({ parsed, pinnedIp: "127.0.0.1", family: 4 }, 2000);
      assert.equal(response.statusCode, 200);
      assert.equal(response.bytesReceived, `host=pinned.invalid:${port}`.length);
    },
  );
});

test("pinned GET rejects redirects and times out", async () => {
  await withServer(
    (req, res) => {
      if (req.url === "/redirect") res.writeHead(302, { Location: "http://127.0.0.1/" }).end();
    },
    async (port) => {
      const at = (path: string) => ({
        parsed: new URL(`http://pinned.invalid:${port}${path}`),
        pinnedIp: "127.0.0.1",
        family: 4 as const,
      });
      await assert.rejects(pinnedHttpGet(at("/redirect"), 2000), /Redirects are disabled/);
      await assert.rejects(pinnedHttpGet(at("/hang"), 100));
    },
  );
});

test("non-public addresses are blocked", () => {
  const blocked = [
    "127.0.0.1", "10.0.0.5", "100.64.0.1", "169.254.169.254", "172.16.0.1", "192.168.1.1", "192.0.0.8",
    "198.18.0.1", "224.0.0.1", "255.255.255.255", "0.0.0.0", "::", "::1", "fd00::1", "fe80::1", "febf::1",
    "::ffff:7f00:1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::", "2001::1", "not-an-ip",
  ];
  for (const ip of blocked) assert.equal(isDisallowedIP(ip), true, ip);
  for (const ip of ["1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"]) assert.equal(isDisallowedIP(ip), false, ip);
});

test("unsafe probe URLs are rejected before any request", async () => {
  const unsafe = [
    "nonsense", "file:///etc/passwd", "http://localhost:8080", "http://localhost.:8080", "http://db.internal",
    "http://printer.local", "http://2130706433/", "http://0x7f.1/", "http://[::ffff:7f00:1]:8000/",
    "https://user:pass@example.com/",
  ];
  for (const url of unsafe) assert.equal(await resolveAndValidateTarget(url), null, url);
});

test("probe request bodies are validated", () => {
  assert.deepEqual(parseProbeRequest({ targets: [target] }), { targets: [target], requestsPerTarget: 4 });
  const invalid: unknown[] = [
    null,
    {},
    { targets: [] },
    { targets: Array.from({ length: 9 }, () => target) },
    { targets: [target], requestsPerTarget: "abc" },
    { targets: [target], requestsPerTarget: 11 },
    { targets: [{ ...target, url: 42 }] },
    { targets: [{ ...target, cores: -1 }] },
  ];
  for (const body of invalid) assert.ok("error" in parseProbeRequest(body), JSON.stringify(body));
});
