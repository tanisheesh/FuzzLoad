import { NextResponse } from "next/server";
import { MAX_PROBE_TARGETS, MAX_REQUESTS_PER_TARGET } from "@/lib/probe-request";

const number = { type: "number" } as const;
const integer = { type: "integer" } as const;
const string = { type: "string" } as const;

const TARGET_INPUT = {
  id: { type: "string", minLength: 1, maxLength: 64 },
  name: { type: "string", minLength: 1, maxLength: 120 },
  url: { type: "string", format: "uri", maxLength: 2048, description: "Public http(s) URL" },
  cores: { type: "number", minimum: 0.5, maximum: 64, default: 2 },
} as const;

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "FuzzLoad Web API",
    version: "1.1",
    description:
      "Health and server-side HTTP probing for the FuzzLoad web app. The Python control plane serves its own OpenAPI reference at /docs on port 8000.",
    contact: { name: "Tanish Poddar", url: "https://tanisheesh.in", email: "hi@tanisheesh.in" },
    license: { name: "GPL-3.0", url: "https://github.com/tanisheesh/FuzzLoad/blob/main/LICENSE" },
  },
  servers: [{ url: "/", description: "Current deployment" }],
  tags: [
    { name: "Health", description: "Runtime liveness" },
    { name: "Probe", description: "Latency measurement and routing weights" },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        operationId: "getHealth",
        summary: "Service health status",
        responses: {
          "200": {
            description: "The web app is running",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", enum: ["ok"] },
                    service: string,
                    uptimeSeconds: integer,
                    timestamp: { type: "string", format: "date-time" },
                    checks: { type: "object", additionalProperties: string },
                  },
                  required: ["status", "service", "uptimeSeconds", "timestamp", "checks"],
                },
              },
            },
          },
        },
      },
    },
    "/api/probe": {
      post: {
        tags: ["Probe"],
        operationId: "probeTargets",
        summary: "Measure public URLs and compute routing weights",
        description:
          "Targets are probed in parallel, with sequential requests per target. Redirects are not followed. A target that is private, loopback, or unresolvable returns statusCode 400 and serverHeader \"Blocked\" without being contacted.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  requestsPerTarget: {
                    type: "integer",
                    minimum: 1,
                    maximum: MAX_REQUESTS_PER_TARGET,
                    default: 4,
                  },
                  targets: {
                    type: "array",
                    minItems: 1,
                    maxItems: MAX_PROBE_TARGETS,
                    items: { type: "object", properties: TARGET_INPUT, required: ["id", "name", "url"] },
                  },
                },
                required: ["targets"],
              },
              example: {
                requestsPerTarget: 2,
                targets: [{ id: "a", name: "Example", url: "https://example.com", cores: 2 }],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Measurements per target",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: string,
                    burstCount: integer,
                    timestamp: { type: "string", format: "date-time" },
                    targets: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          ...TARGET_INPUT,
                          statusCode: { type: "integer", description: "0 if the target was unreachable" },
                          bytesReceived: integer,
                          serverHeader: string,
                          p50LatencyMs: number,
                          p95LatencyMs: number,
                          p99LatencyMs: number,
                          errorRate: number,
                          estimatedCpu: number,
                          anfisScore: number,
                          gpScore: number,
                          rawWeight: number,
                          assignedWeightPct: integer,
                          samples: { type: "array", items: number },
                          status: { type: "string", enum: ["probed", "slow", "offline"] },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": {
            description: "Malformed or out-of-bounds request body",
            content: {
              "application/json": {
                schema: { type: "object", properties: { error: string }, required: ["error"] },
              },
            },
          },
        },
      },
    },
  },
} as const;

export function GET() {
  return NextResponse.json(OPENAPI_SPEC, { headers: { "Cache-Control": "public, max-age=300" } });
}
