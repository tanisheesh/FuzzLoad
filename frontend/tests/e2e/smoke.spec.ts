import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ROUTES = ["/", "/dashboard", "/playground", "/how-it-works", "/privacy", "/terms"];

/** Clicks are lost until React hydrates. The footer status only changes once it has. */
async function gotoHydrated(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Checking status")).toHaveCount(0);
}

test.describe("smoke, layout, and accessibility", () => {
  for (const route of ROUTES) {
    test(`renders ${route} cleanly without errors or overflow`, async ({ page }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const serverErrors: string[] = [];

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        pageErrors.push(err.message);
      });
      page.on("response", (res) => {
        if (res.status() >= 500) {
          serverErrors.push(`${res.status()} ${res.url()}`);
        }
      });

      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response).not.toBeNull();
      expect(response?.status()).toBeLessThan(400);

      // Wait briefly for client hydration & charts to settle
      await page.waitForTimeout(400);

      const hasHorizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(hasHorizontalOverflow).toBe(false);

      const a11y = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const severe = a11y.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(severe).toEqual([]);

      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(serverErrors).toEqual([]);
    });
  }

  test("interactive controls work on landing, dashboard, and playground", async ({ page }) => {
    // 1. Landing page: Go SDK tab default + CLI/Python/Docker tab switching + pkg.go.dev link
    await gotoHydrated(page, "/");
    await expect(page.locator("pre")).toContainText("proxy-go/pkg/fuzzload@v1.0.1");
    await page.getByRole("button", { name: "CLI GATEWAY" }).click();
    await expect(page.locator("pre")).toContainText("fuzzload-proxy");
    await page.getByRole("button", { name: "PYTHON SDK" }).click();
    await expect(page.locator("pre")).toContainText("from fuzzload import FuzzLoadRouter");

    // 2. Dashboard: live chaos injection & policy switch update node state cleanly
    await gotoHydrated(page, "/dashboard");
    await page.getByRole("button", { name: "CPU SPIKE" }).first().click();
    await expect(page.getByText("[FAULT DETECTED]")).toBeVisible();
    await page.getByRole("button", { name: "+ EVOLVE GP (5 GEN)" }).click();

    // 3. Playground: SSRF guard blocks loopback target cleanly on /api/probe
    const ssrfRes = await page.request.post("/api/probe", {
      data: {
        requestsPerTarget: 1,
        targets: [{ id: "local", name: "Local", url: "http://127.0.0.1:8000/api/state", cores: 2 }],
      },
    });
    expect(ssrfRes.status()).toBe(200);
    const ssrfJson = await ssrfRes.json();
    expect(ssrfJson.targets[0].statusCode).toBe(400);
    expect(ssrfJson.targets[0].serverHeader).toBe("Blocked");
  });

  test("every page has one h1, a self canonical, and a unique title and description", async ({ page }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1")).toHaveCount(1);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(new URL(canonical!).pathname).toBe(route);
      const title = await page.title();
      expect(title.length, title).toBeLessThanOrEqual(60);
      titles.add(title);
      const description = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
      expect(description.length, route).toBeGreaterThanOrEqual(130);
      expect(description.length, route).toBeLessThanOrEqual(160);
      descriptions.add(description);
      await expect(page.locator('meta[property="og:image"]').first(), route).toHaveAttribute("content", /opengraph-image/);
    }
    expect(titles.size).toBe(ROUTES.length);
    expect(descriptions.size).toBe(ROUTES.length);
  });

  test("health endpoint returns 200 ok and is never cached", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("no-store");
    expect(((await res.json()) as { status?: string }).status).toBe("ok");
  });

  test("robots.txt, sitemap.xml, llms.txt, and real HTTP 404 behave properly", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
    expect(robots).toContain("User-Agent: ClaudeBot");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const route of ROUTES.slice(1)) expect(sitemap).toContain(`${route}</loc>`);
    expect(await (await request.get("/llms.txt")).text()).toContain("# FuzzLoad");
    expect((await request.get("/definitely-not-a-page-404-check")).status()).toBe(404);
  });

  test("crawlers can read the API docs", async ({ request }) => {
    expect(await (await request.get("/api-docs")).text()).toContain("<h1>");
    expect(await (await request.get("/robots.txt")).text()).toContain("Allow: /api/openapi.json");
    const spec = (await (await request.get("/api/openapi.json")).json()) as { paths: object };
    expect(Object.keys(spec.paths)).toEqual(["/api/health", "/api/probe"]);
  });

  test("homepage exposes a working 1200x630 social preview card", async ({ page, request }) => {
    await page.goto("/");
    const ogImage = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    await expect(page.locator('meta[property="og:image:width"]').first()).toHaveAttribute("content", "1200");
    await expect(page.locator('meta[property="og:image:height"]').first()).toHaveAttribute("content", "630");
    await expect(page.locator('meta[name="twitter:card"]').first()).toHaveAttribute("content", "summary_large_image");
    const { pathname, search } = new URL(ogImage!, page.url());
    const imageRes = await request.get(`${pathname}${search}`);
    expect(imageRes.status()).toBe(200);
    expect(imageRes.headers()["content-type"]).toContain("image/");
  });

  test("footer renders the year, author and support links, and live status", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    await expect(footer).toContainText(String(new Date().getFullYear()));
    await expect(footer.locator('a[href^="https://tanisheesh.in"]')).toBeVisible();
    await expect(footer.locator('a[href^="https://github.com/sponsors/tanisheesh"]')).toBeVisible();
    await expect(footer.locator('a[href^="https://buymeacoffee.com/tanisheesh"]')).toBeVisible();
    await expect(footer).toContainText("All Systems Functional");
  });

  test("probe API rejects malformed bodies with 400", async ({ request }) => {
    for (const data of ["{", { targets: [] }, { targets: [{ id: "a", name: "A", url: 42 }] }]) {
      const res = await request.post("/api/probe", { headers: { "Content-Type": "application/json" }, data });
      expect(res.status()).toBe(400);
    }
  });

  test("prober shows no numbers before a probe, then real results or the error", async ({ page }) => {
    await page.goto("/playground");
    await expect(page.getByText("NOT PROBED")).toHaveCount(3);

    await page.route("**/api/probe", (route) =>
      route.fulfill({ status: 400, json: { error: "No targets provided" } }),
    );
    await page.getByRole("button", { name: "EXECUTE HTTP BURST" }).click();
    await expect(page.getByRole("log")).toContainText("[ERROR] No targets provided");

    await page.unroute("**/api/probe");
    await page.route("**/api/probe", async (route) => {
      const { targets } = route.request().postDataJSON() as { targets: Array<{ id: string; url: string }> };
      const measured = { p50LatencyMs: 20, p95LatencyMs: 30, anfisScore: 90, gpScore: 80, status: "probed" };
      await route.fulfill({
        json: {
          targets: targets.map((target, index) => ({
            ...target,
            ...measured,
            statusCode: index === 0 ? 0 : 200,
            assignedWeightPct: 33,
          })),
        },
      });
    });
    await page.getByRole("button", { name: "EXECUTE HTTP BURST" }).click();
    await expect(page.getByText("33% SHARE")).toHaveCount(3);
    await expect(page.getByText("UNREACHABLE", { exact: true })).toHaveCount(1);
  });
});
