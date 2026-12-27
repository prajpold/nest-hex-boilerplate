import { ArgumentsHost, BadRequestException, HttpStatus, Logger } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DomainError, DomainErrorKind } from "@shared/domain/domain-error.base";

import { ProblemDetailsFilter } from "./problem-details.filter";

class DefaultError extends DomainError {}

class KindError extends DomainError {
  constructor(override readonly kind: DomainErrorKind) {
    super("Broken rule");
  }
}

describe("ProblemDetailsFilter", () => {
  const logError = vi.spyOn(Logger.prototype, "error");
  const response = { status: vi.fn(), json: vi.fn() };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ method: "GET", url: "/api/things" }),
    }),
  } as unknown as ArgumentsHost;

  const handle = (exception: unknown): unknown => {
    new ProblemDetailsFilter().catch(exception, host);
    return response.json.mock.calls[0][0];
  };

  beforeEach(() => {
    vi.resetAllMocks();
    response.status.mockReturnValue(response);
    logError.mockReturnValue(undefined);
  });

  it.each<[DomainErrorKind, HttpStatus]>([
    ["validation", 400],
    ["unauthorized", 401],
    ["not_found", 404],
    ["conflict", 409],
  ])("maps the domain error kind %s to %i", (kind, status) => {
    const body = handle(new KindError(kind));

    expect(response.status).toHaveBeenCalledWith(status);
    expect(body).toEqual({
      error: {
        type: "about:blank",
        title: "KindError",
        status,
        detail: "Broken rule",
        instance: "/api/things",
      },
    });
  });

  it("treats a domain error without its own kind as a validation error", () => {
    handle(new DefaultError("Broken rule"));

    expect(response.status).toHaveBeenCalledWith(400);
  });

  it("keeps the status of an HttpException and joins its messages", () => {
    const body = handle(new BadRequestException(["first", "second"]));

    expect(response.status).toHaveBeenCalledWith(400);
    expect(body).toMatchObject({
      error: {
        title: "BadRequestException",
        status: 400,
        detail: "first, second",
      },
    });
  });

  it("keeps the status and message of a client error raised by Express middleware", () => {
    const body = handle(
      Object.assign(new Error("request entity too large"), {
        name: "PayloadTooLargeError",
        status: 413,
        expose: true,
      }),
    );

    expect(response.status).toHaveBeenCalledWith(413);
    expect(body).toMatchObject({
      error: { title: "PayloadTooLargeError", status: 413, detail: "request entity too large" },
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it.each([
    ["is not exposed", { status: 403, expose: false }],
    ["has a server status", { status: 503, expose: true }],
  ])("hides the details of an error that %s", (_, properties) => {
    const body = handle(Object.assign(new Error("internal secret"), properties));

    expect(response.status).toHaveBeenCalledWith(500);
    expect(body).toMatchObject({ error: { detail: "An unexpected error occurred" } });
  });

  it("hides the details of an unknown error", () => {
    const body = handle(new Error("password authentication failed for user postgres"));

    expect(response.status).toHaveBeenCalledWith(500);
    expect(body).toEqual({
      error: {
        type: "about:blank",
        title: "InternalServerError",
        status: 500,
        detail: "An unexpected error occurred",
        instance: "/api/things",
      },
    });
  });
});
