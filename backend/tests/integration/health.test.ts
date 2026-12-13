import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";

describe("GET /api/health", () => {
  it("returns service health", async () => {
    const app = createApp();

    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: "ok",
    });
    expect(typeof res.body.timestamp).toBe("string");
  });

  it("returns degraded when db ping times out", async () => {
    const prev = process.env.HEALTHCHECK_TIMEOUT_MS;
    process.env.HEALTHCHECK_TIMEOUT_MS = "10";
    const app = createApp({ dbPing: () => new Promise(() => {}) });
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body.status).toBe("degraded");
    expect(res.body.db).toBe("down");
    if (prev === undefined) delete process.env.HEALTHCHECK_TIMEOUT_MS;
    else process.env.HEALTHCHECK_TIMEOUT_MS = prev;
  });
});
