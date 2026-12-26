import { validate as isUuid } from "uuid";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { LOG_DESTINATION } from "@shared/infrastructure/logging/logging.tokens";

import { TestApp, TestUser, createTestApp } from "./support/test-app";

interface LogEntry {
  level: number;
  msg?: string;
  context?: string;
  req?: { id: string; url: string };
  res?: { statusCode: number };
}

describe("Logging (e2e)", () => {
  const output: string[] = [];
  let testApp: TestApp;
  let user: TestUser;

  /** Fails when a line is not valid JSON. */
  const entries = (): LogEntry[] => output.map((line) => JSON.parse(line) as LogEntry);

  /** The entry of a request is written after its response, so wait for it. */
  const entriesOf = async (id: string): Promise<LogEntry[]> =>
    vi.waitFor(() => {
      const found = entries().filter(({ req }) => req?.id === id);
      expect(found.some(({ res }) => res !== undefined)).toBe(true);
      return found;
    });

  beforeAll(async () => {
    vi.stubEnv("LOG_LEVEL", "info");
    vi.stubEnv("NODE_ENV", "development"); // logs the SQL queries too
    testApp = await createTestApp({
      override: (builder) =>
        builder
          .overrideProvider(LOG_DESTINATION)
          .useValue({ write: (line: string) => void output.push(line) }),
    });
    user = await testApp.createUser("user@example.com");
  });

  beforeEach(() => {
    output.length = 0;
  });

  afterAll(async () => {
    await testApp?.close();
    vi.unstubAllEnvs();
  });

  it("returns a valid id of the client and writes it to all logs of the request", async () => {
    const response = await testApp
      .http()
      .get("/api/users/me")
      .set("X-Request-Id", "client-id_1.2")
      .auth(user.accessToken, { type: "bearer" })
      .expect(200);

    expect(response.headers["x-request-id"]).toBe("client-id_1.2");
    const logged = await entriesOf("client-id_1.2");
    expect(logged.some(({ context }) => context === "TypeORM")).toBe(true);
    expect(logged).toHaveLength(output.length);
  });

  it("replaces a missing and an invalid id with a UUID", async () => {
    const missing = await testApp.http().get("/api");
    const invalid = await testApp.http().get("/api").set("X-Request-Id", "not valid!");

    for (const { headers } of [missing, invalid]) {
      expect(isUuid(headers["x-request-id"])).toBe(true);
      expect(await entriesOf(headers["x-request-id"])).not.toHaveLength(0);
    }
    expect(output.join("")).not.toContain('"id":"not valid!"');
  });

  it("gives an id to requests that reach no route", async () => {
    const unknown = await testApp.http().get("/unknown").expect(404);
    const malformed = await testApp
      .http()
      .post("/api/auth/login")
      .type("application/json")
      .send('{"password":"secret-in-body')
      .expect(400);

    for (const { headers } of [unknown, malformed]) {
      expect(await entriesOf(headers["x-request-id"])).toHaveLength(1);
    }
    expect(output.join("")).not.toContain("secret-in-body");
  });

  it("does not log tokens, cookies and passwords", async () => {
    await testApp
      .http()
      .get("/api/users/me")
      .set("X-Request-Id", "with-token")
      .set("Cookie", "session=secret-cookie")
      .auth(user.accessToken, { type: "bearer" })
      .expect(200);
    const login = await testApp
      .http()
      .post("/api/auth/login")
      .set("X-Request-Id", "with-password")
      .send({ email: user.email, password: user.password })
      .expect(200);
    await entriesOf("with-token");
    await entriesOf("with-password");

    const text = output.join("");
    expect(text).not.toContain(user.accessToken);
    expect(text).not.toContain("secret-cookie");
    expect(text).not.toContain(user.password);
    expect(text).not.toContain(login.body.data.refreshToken);
  });

  it("logs a probe only when it fails", async () => {
    await testApp.http().get("/livez").expect(200);
    await testApp.http().get("/readyz").expect(200);

    const query = vi.spyOn(testApp.dataSource, "query").mockRejectedValue(new Error("down"));
    await testApp.http().get("/readyz").set("X-Request-Id", "failed-probe").expect(503);
    query.mockRestore();

    const failed = await entriesOf("failed-probe");
    expect(failed.some(({ res, level }) => res?.statusCode === 503 && level === 50)).toBe(true);
    const requests = entries().filter(({ res }) => res !== undefined);
    expect(requests).toHaveLength(1);
  });
});
