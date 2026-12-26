import { version as uuidVersion } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { TestApp, TestUser, createTestApp } from "./support/test-app";

describe("Users (e2e)", () => {
  let testApp: TestApp;
  let newUser: TestUser;
  let viewer: TestUser;

  const get = (path: string, user: TestUser) =>
    testApp.http().get(path).auth(user.accessToken, { type: "bearer" });

  const countUsers = async (email: string): Promise<number> => {
    const rows: unknown[] = await testApp.dataSource.query(
      `SELECT 1 FROM "users" WHERE "email" = $1`,
      [email],
    );
    return rows.length;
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

  describe("registration", () => {
    it("returns the id as a UUID v7 string", async () => {
      const response = await testApp
        .http()
        .post("/api/users")
        .send({ email: "string-id@example.com", password: "password123" })
        .expect(201);

      expect(uuidVersion(response.body.data.id)).toBe(7);
    });

    it("stores no user when the default role is missing", async () => {
      const email = "no-role@example.com";
      const rename = (from: string, to: string) =>
        testApp.dataSource.query(`UPDATE "roles" SET "name" = $2 WHERE "name" = $1`, [from, to]);

      await rename("user", "renamed");
      try {
        await testApp
          .http()
          .post("/api/users")
          .send({ email, password: "password123" })
          .expect(500);
      } finally {
        await rename("renamed", "user");
      }

      expect(await countUsers(email)).toBe(0);
    });

    it("accepts only one of two parallel registrations of one email", async () => {
      const email = "parallel@example.com";
      const register = () =>
        testApp.http().post("/api/users").send({ email, password: "password123" });

      const responses = await Promise.all([register(), register()]);

      expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([201, 409]);
      expect(await countUsers(email)).toBe(1);
    });
  });

  describe("reading the own account", () => {
    it("returns the own data to a newly registered user", async () => {
      const { body } = await get("/api/users/me", newUser).expect(200);

      expect(body).toEqual({ data: { id: newUser.id, email: newUser.email, isActive: true } });
    });

    it("does not give access to the own id through the users:read endpoint", async () => {
      await get(`/api/users/${newUser.id}`, newUser).expect(403);
    });

    it("returns 401 without a token", async () => {
      await testApp.http().get("/api/users/me").expect(401);
    });
  });

  describe("reading a user", () => {
    it.each(["invalid", "b1749282-e594-4e24-8d8e-8f3bce5ad5d4"])(
      "returns 400 for the id %s",
      async (id) => {
        await get(`/api/users/${id}`, viewer).expect(400);
      },
    );

    it("returns 404 for an unknown id", async () => {
      await get("/api/users/0198a7d7-51c9-7000-8000-000000000000", viewer).expect(404);
    });
  });

  describe("pagination", () => {
    it("uses page 1 and limit 20 by default", async () => {
      const { body } = await get("/api/users", viewer).expect(200);

      expect(body.meta).toMatchObject({ page: 1, limit: 20 });
    });

    it("returns the requested page", async () => {
      const { body } = await get("/api/users?page=2&limit=1", viewer).expect(200);

      expect(body.data).toHaveLength(1);
      expect(body.meta).toMatchObject({ page: 2, limit: 1 });
    });

    it.each(["limit=0", "limit=101", "page=abc", "page=0", "page=1.5", "page=1e30"])(
      "returns 400 for %s",
      async (query) => {
        await get(`/api/users?${query}`, viewer).expect(400);
      },
    );
  });
});
