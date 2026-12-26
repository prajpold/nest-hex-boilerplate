import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { TestApp, createTestApp } from "./support/test-app";

describe("Probes (e2e)", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it.each(["/livez", "/readyz"])("GET %s returns 200 without a token", async (path) => {
    await testApp.http().get(path).expect(200);
  });

  it("reports only readiness as failed when the database check fails", async () => {
    const query = vi
      .spyOn(testApp.dataSource, "query")
      .mockRejectedValue(new Error("connection refused"));

    await testApp.http().get("/readyz").expect(503);
    await testApp.http().get("/livez").expect(200);
    expect(query).toHaveBeenCalledOnce();
  });

  it("GET /health no longer exists", async () => {
    await testApp.http().get("/health").expect(404);
  });
});
