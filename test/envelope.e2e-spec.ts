import { Response } from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { TestApp, TestUser, createTestApp } from "./support/test-app";

interface OpenApiResponse {
  content?: { "application/json": { schema: { required?: string[] } } };
}

describe("Response envelope (e2e)", () => {
  let testApp: TestApp;
  let newUser: TestUser;
  let viewer: TestUser;

  const get = (path: string, user: TestUser) =>
    testApp.http().get(path).auth(user.accessToken, { type: "bearer" });

  const expectData = (response: Response, keys: string[] = ["data"]) => {
    expect(response.ok).toBe(true);
    expect(response.type).toBe("application/json");
    expect(Object.keys(response.body)).toEqual(keys);
    expect(response.body.data).not.toHaveProperty("data");
  };

  const expectError = (response: Response, status: number) => {
    expect(response.status).toBe(status);
    expect(response.type).toBe("application/json");
    expect(Object.keys(response.body)).toEqual(["error"]);
    expect(response.body.error).toEqual({
      type: "about:blank",
      title: expect.any(String),
      status,
      detail: expect.any(String),
      instance: expect.any(String),
    });
  };

  beforeAll(async () => {
    testApp = await createTestApp();
    [newUser, viewer] = await Promise.all([
      testApp.createUser("new@example.com"),
      testApp.createUser("viewer@example.com", "viewer"),
    ]);
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it("returns single results in data", async () => {
    const registration = await testApp
      .http()
      .post("/api/users")
      .send({ email: "other@example.com", password: "password123" });
    expectData(registration);
    expect(Object.keys(registration.body.data)).toEqual(["id"]);

    const login = await testApp
      .http()
      .post("/api/auth/login")
      .send({ email: viewer.email, password: viewer.password });
    expectData(login);
    expect(Object.keys(login.body.data)).toEqual(["accessToken", "refreshToken"]);

    const user = await get(`/api/users/${newUser.id}`, viewer);
    expectData(user);
    expect(user.body.data).toEqual({
      id: newUser.id,
      email: newUser.email,
      isActive: true,
    });

    const greeting = await get("/api", newUser);
    expectData(greeting);
    expect(greeting.body.data).toBe("Hello World!");
  });

  it("returns a list in data and the page information in meta", async () => {
    const list = await get("/api/users", viewer);

    expectData(list, ["data", "meta"]);
    expect(list.body.data).toBeInstanceOf(Array);
    expect(list.body.meta).toEqual({
      page: 1,
      limit: 20,
      totalItems: list.body.data.length,
      totalPages: 1,
    });
  });

  it.each(["/livez", "/readyz"])("returns the status of %s in data", async (path) => {
    const probe = await testApp.http().get(path);

    expectData(probe);
    expect(probe.body.data.status).toBe("ok");
  });

  it("returns every failure in error", async () => {
    expectError(await testApp.http().post("/api/users").send({ email: "invalid" }), 400);
    expectError(
      await testApp.http().post("/api/users").type("application/json").send('{"email":'),
      400,
    );
    expectError(
      await testApp
        .http()
        .post("/api/users")
        .send({ email: "a".repeat(200 * 1024) }),
      413,
    );
    expectError(
      await testApp
        .http()
        .post("/api/users")
        .set("Content-Type", "application/json; charset=unknown")
        .send("{}"),
      415,
    );
    expectError(await testApp.http().get("/api/users"), 401);
    expectError(await get("/api/users", newUser), 403);
    expectError(await get("/api/users/0198a7d7-51c9-7000-8000-000000000000", viewer), 404);
    expectError(await testApp.http().get("/unknown"), 404);

    const query = vi.spyOn(testApp.dataSource, "query").mockRejectedValue(new Error("down"));
    expectError(await testApp.http().get("/readyz"), 503);
    query.mockRestore();
  });

  it("documents the envelope for every response", async () => {
    const { body } = await testApp.http().get("/api/docs-json").expect(200);
    const operations = Object.entries<Record<string, { responses: object }>>(body.paths);
    expect(operations.length).toBeGreaterThan(0);

    for (const [path, methods] of operations) {
      for (const [method, { responses }] of Object.entries(methods)) {
        for (const [status, response] of Object.entries<OpenApiResponse>({
          ...responses,
        })) {
          const required = response.content?.["application/json"].schema.required;
          const field = Number(status) < 400 ? "data" : "error";

          expect(
            status === "204" || required?.includes(field),
            `${method} ${path} ${status} documents ${field}`,
          ).toBe(true);
        }
      }
    }
  });
});
