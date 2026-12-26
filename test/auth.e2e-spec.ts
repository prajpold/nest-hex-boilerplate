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
});
