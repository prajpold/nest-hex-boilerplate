import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { TestApp, TestUser, createTestApp } from "./support/test-app";

describe("Auth (e2e)", () => {
  let testApp: TestApp;
  let user: TestUser;

  const post = (path: string, body: object) => testApp.http().post(`/api/auth/${path}`).send(body);

  const login = async (): Promise<{ accessToken: string; refreshToken: string }> => {
    const { body } = await post("login", { email: user.email, password: user.password }).expect(
      200,
    );
    return body.data;
  };

  const setActive = (isActive: boolean): Promise<unknown> =>
    testApp.dataSource.query(`UPDATE "users" SET "isActive" = $2 WHERE "id" = $1`, [
      user.id,
      isActive,
    ]);

  beforeAll(async () => {
    testApp = await createTestApp();
    user = await testApp.createUser("user@example.com");
  });

  afterAll(async () => {
    await testApp?.close();
  });

  describe("login", () => {
    it("returns an access token that works", async () => {
      const { accessToken } = await login();

      await testApp.http().get("/api").auth(accessToken, { type: "bearer" }).expect(200);
    });

    it("returns a refresh token that does not work as an access token", async () => {
      const { refreshToken } = await login();

      await testApp.http().get("/api").auth(refreshToken, { type: "bearer" }).expect(401);
    });

    it("answers wrong credentials and an inactive user with the same 401", async () => {
      const { email, password } = user;
      const wrongPassword = await post("login", { email, password: "wrong-password" }).expect(401);
      const unknownEmail = await post("login", { email: "x@example.com", password }).expect(401);

      await setActive(false);
      const inactive = await post("login", { email, password }).expect(401);
      await setActive(true);

      expect(unknownEmail.body).toEqual(wrongPassword.body);
      expect(inactive.body).toEqual(wrongPassword.body);
    });
  });

  describe("refresh", () => {
    it("returns a new pair and accepts the old token only once", async () => {
      const old = await login();

      const { body } = await post("refresh", { refreshToken: old.refreshToken }).expect(200);
      expect(body.data.refreshToken).not.toBe(old.refreshToken);
      await testApp.http().get("/api").auth(body.data.accessToken, { type: "bearer" }).expect(200);

      await post("refresh", { refreshToken: old.refreshToken }).expect(401);
      await post("refresh", { refreshToken: body.data.refreshToken }).expect(200);
    });

    it("accepts only one of two parallel refreshes", async () => {
      const { refreshToken } = await login();

      const responses = await Promise.all([
        post("refresh", { refreshToken }),
        post("refresh", { refreshToken }),
      ]);

      expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([200, 401]);
    });

    it("refuses an unknown and an expired token", async () => {
      await post("refresh", { refreshToken: "unknown" }).expect(401);

      const { refreshToken } = await login();
      await testApp.dataSource.query(
        `UPDATE "refresh_tokens" SET "expiresAt" = now() - interval '2 days'`,
      );
      await post("refresh", { refreshToken }).expect(401);
    });

    it("refuses the token of an inactive user", async () => {
      const { refreshToken } = await login();

      await setActive(false);
      await post("refresh", { refreshToken }).expect(401);
      await setActive(true);
    });
  });

  describe("logout", () => {
    it("revokes the token and returns no body", async () => {
      const { refreshToken } = await login();

      const response = await post("logout", { refreshToken }).expect(204);
      expect(response.text).toBe("");

      await post("refresh", { refreshToken }).expect(401);
    });

    it("gives the same answer for an unknown token", async () => {
      await post("logout", { refreshToken: "unknown" }).expect(204);
    });
  });
});
