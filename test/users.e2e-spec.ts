import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { TestApp, TestUser, createTestApp } from "./support/test-app";

describe("Users (e2e)", () => {
  let testApp: TestApp;
  let newUser: TestUser;
  let viewer: TestUser;

  const get = (path: string, user: TestUser) =>
    testApp.http().get(path).auth(user.accessToken, { type: "bearer" });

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

  describe("access to user data", () => {
    it("gives a new user only the default role", async () => {
      const roles = await testApp.dataSource.query(
        `SELECT r."name" FROM "roles" r JOIN "user_roles" ur ON ur."role_id" = r."id"
         WHERE ur."user_id" = $1`,
        [newUser.id],
      );

      expect(roles).toEqual([{ name: "user" }]);
    });

    it("refuses a newly registered user", async () => {
      const list = await get("/api/users", newUser).expect(403);
      const other = await get(`/api/users/${viewer.id}`, newUser).expect(403);

      expect(list.text + other.text).not.toContain("viewer@example.com");
    });

    it("allows a user with the viewer role", async () => {
      await get("/api/users", viewer).expect(200);
      await get(`/api/users/${newUser.id}`, viewer).expect(200);
    });
  });
});
