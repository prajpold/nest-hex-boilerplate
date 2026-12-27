import { CallHandler, ExecutionContext, StreamableFile } from "@nestjs/common";
import { firstValueFrom, of } from "rxjs";
import { describe, expect, it } from "vitest";

import { PaginationParams, buildPaginatedResult } from "@shared/kernel/pagination";

import { ResponseEnvelopeInterceptor } from "./response-envelope.interceptor";

describe("ResponseEnvelopeInterceptor", () => {
  const wrap = (value: unknown, statusCode = 200): Promise<unknown> => {
    const context = {
      switchToHttp: () => ({ getResponse: () => ({ statusCode }) }),
    } as unknown as ExecutionContext;
    const next: CallHandler<unknown> = { handle: () => of(value) };

    return firstValueFrom(new ResponseEnvelopeInterceptor().intercept(context, next));
  };

  it("puts a value in data", async () => {
    expect(await wrap({ id: "1" })).toEqual({ data: { id: "1" } });
    expect(await wrap("text")).toEqual({ data: "text" });
  });

  it("keeps the data field when there is no value", async () => {
    expect(await wrap(null)).toEqual({ data: null });
    expect(await wrap(undefined)).toEqual({ data: null });
  });

  it("splits a paginated result into data and meta", async () => {
    const page = buildPaginatedResult(["a", "b"], 5, new PaginationParams(2, 2));

    expect(await wrap(page)).toEqual({
      data: ["a", "b"],
      meta: { page: 2, limit: 2, totalItems: 5, totalPages: 3 },
    });
  });

  it("still wraps an object that has its own data and meta fields", async () => {
    const resource = { data: [1], meta: { page: 1 } };

    expect(await wrap(resource)).toEqual({ data: resource });
  });

  it("returns no body with status 204", async () => {
    expect(await wrap({ id: "1" }, 204)).toBeUndefined();
  });

  it("does not wrap a streamed file", async () => {
    const file = new StreamableFile(Buffer.from("content"));

    expect(await wrap(file)).toBe(file);
  });
});
