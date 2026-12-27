import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { TestApp, createTestApp } from "./support/test-app";

describe("Application (e2e)", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it("GET /api without a token returns 401 in the error format", async () => {
    const response = await testApp.http().get("/api").expect(401);

    expect(response.body).toEqual({
      error: {
        type: "about:blank",
        title: "UnauthorizedException",
        status: 401,
        detail: "Unauthorized",
        instance: "/api",
      },
    });
  });

  it("serves the probes without the prefix", async () => {
    await testApp.http().get("/readyz").expect(200);
    await testApp.http().get("/api/readyz").expect(404);
  });

  it("serves the Swagger pages under the prefix", async () => {
    const response = await testApp.http().get("/api/docs").expect(200);

    expect(response.text).toContain("swagger-ui");
  });
});
