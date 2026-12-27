import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { TestApp, createTestApp } from "./support/test-app";

describe("HTTP protection (e2e)", () => {
  const generalLimit = 15;
  const allowedOrigin = "https://app.example.com";
  let testApp: TestApp;

  /** Every test uses its own client address, so the counters do not affect each other. */
  const get = (path: string, clientAddress: string) =>
    testApp.http().get(path).set("X-Forwarded-For", clientAddress);

  const login = (clientAddress: string) =>
    testApp
      .http()
      .post("/api/auth/login")
      .set("X-Forwarded-For", clientAddress)
      .send({ email: "unknown@example.com", password: "password123" });

  beforeAll(async () => {
    vi.stubEnv("THROTTLE_LIMIT", String(generalLimit));
    vi.stubEnv("CORS_ORIGINS", `${allowedOrigin}, http://localhost:5173`);
    vi.stubEnv("TRUST_PROXY_HOPS", "1");
    testApp = await createTestApp({ rateLimits: true });
  });

  afterAll(async () => {
    await testApp?.close();
    vi.unstubAllEnvs();
  });

  it("returns 429 for the 11th login of one client address within a minute", async () => {
    for (let i = 0; i < 10; i++) {
      await login("203.0.113.1").expect(401);
    }

    const response = await login("203.0.113.1").expect(429);
    expect(response.body).toEqual({ error: expect.objectContaining({ status: 429 }) });

    await login("203.0.113.2").expect(401);
  });

  it("uses the address that the trusted proxy added, not the one from the client", async () => {
    for (let i = 0; i < 10; i++) {
      await login(`198.51.100.${i}, 203.0.113.3`).expect(401);
    }

    await login("198.51.100.99, 203.0.113.3").expect(429);
  });

  it.each(["/api/auth/refresh", "/api/users"])("limits POST %s strictly", async (path) => {
    const post = () =>
      testApp
        .http()
        .post(path)
        .set("X-Forwarded-For", `203.0.113.4${path.length % 10}`)
        .send({});

    for (let i = 0; i < 10; i++) {
      await post().expect(400);
    }

    await post().expect(429);
  });

  it("applies the general limit to all routes together, but not to the probes", async () => {
    const client = "203.0.113.5";
    for (let i = 0; i < generalLimit; i++) {
      await get(i % 2 === 0 ? "/api" : "/api/users", client).expect(401);
    }
    await get("/api", client).expect(429);

    for (let i = 0; i <= generalLimit; i++) {
      await get("/livez", client).expect(200);
      await get("/readyz", client).expect(200);
    }
  });

  it.each(["/livez", "/api", "/unknown", "/api/docs"])(
    "sends security headers with %s",
    async (path) => {
      const { headers } = await get(path, "203.0.113.6");

      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["content-security-policy"]).toContain("default-src 'self'");
      expect(headers).not.toHaveProperty("x-powered-by");
    },
  );

  it("allows only the configured origins", async () => {
    const allowed = await get("/livez", "203.0.113.7").set("Origin", allowedOrigin);
    expect(allowed.headers["access-control-allow-origin"]).toBe(allowedOrigin);

    const other = await get("/livez", "203.0.113.7").set("Origin", "https://evil.example.com");
    expect(other.headers).not.toHaveProperty("access-control-allow-origin");
  });

  it("answers the preflight request of a configured origin", async () => {
    const { headers } = await testApp
      .http()
      .options("/api/users/me")
      .set("Origin", allowedOrigin)
      .set("Access-Control-Request-Method", "GET")
      .set("Access-Control-Request-Headers", "authorization")
      .expect(204);

    expect(headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(headers["access-control-allow-headers"]).toContain("authorization");
  });
});
