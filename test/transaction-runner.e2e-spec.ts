import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "@shared/application/ports/transaction-runner.port";
import { TypeOrmTransactionRunner } from "@shared/infrastructure/database/typeorm-transaction-runner.adapter";

import { TestApp, createTestApp } from "./support/test-app";

describe("TypeOrmTransactionRunner (e2e)", () => {
  let testApp: TestApp;
  let runner: TransactionRunner;
  let context: TypeOrmTransactionRunner;

  const insert = (email: string): Promise<unknown> =>
    context.manager.query(`INSERT INTO "users" ("email", "passwordHash") VALUES ($1, 'hash')`, [
      email,
    ]);

  /** Reads through another connection, so it sees only committed rows. */
  const committedEmails = async (): Promise<string[]> => {
    const rows: { email: string }[] = await testApp.dataSource.query(
      `SELECT "email" FROM "users" ORDER BY "email"`,
    );
    return rows.map(({ email }) => email);
  };

  beforeAll(async () => {
    testApp = await createTestApp();
    runner = testApp.app.get<TransactionRunner>(TRANSACTION_RUNNER);
    context = testApp.app.get(TypeOrmTransactionRunner);
  });

  beforeEach(async () => {
    await testApp.cleanDatabase();
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it("commits all changes and returns the result", async () => {
    const result = await runner.run(async () => {
      await insert("a@example.com");
      await insert("b@example.com");
      expect(await committedEmails()).toEqual([]);
      return "done";
    });

    expect(result).toBe("done");
    expect(await committedEmails()).toEqual(["a@example.com", "b@example.com"]);
  });

  it("rolls back all changes when the work fails", async () => {
    const work = runner.run(async () => {
      await insert("a@example.com");
      throw new Error("failed");
    });

    await expect(work).rejects.toThrow("failed");
    expect(await committedEmails()).toEqual([]);
  });

  it("joins the outer transaction in a nested call", async () => {
    const work = runner.run(async () => {
      const outer = context.manager;
      await runner.run(async () => {
        expect(context.manager).toBe(outer);
        await insert("nested@example.com");
      });
      expect(await committedEmails()).toEqual([]);
      throw new Error("outer failed");
    });

    await expect(work).rejects.toThrow("outer failed");
    expect(await committedEmails()).toEqual([]);
  });

  it("uses the default manager outside of a transaction", () => {
    expect(context.manager).toBe(testApp.dataSource.manager);
  });
});
