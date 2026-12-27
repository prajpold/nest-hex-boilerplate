import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Request, Response } from "express";

import { DomainError, DomainErrorKind } from "@shared/domain/domain-error.base";
import { ApiErrorResponse, ProblemDetails } from "@shared/kernel/api-response";

const STATUS_BY_KIND: Record<DomainErrorKind, HttpStatus> = {
  validation: HttpStatus.BAD_REQUEST,
  unauthorized: HttpStatus.UNAUTHORIZED,
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
};

interface ExposedClientError extends Error {
  status: number;
  expose: true;
}

/** Express middleware, such as the body parser, reports client errors this way (http-errors). */
const isExposedClientError = (exception: unknown): exception is ExposedClientError => {
  if (!(exception instanceof Error)) {
    return false;
  }

  const { status, expose } = exception as Partial<ExposedClientError>;
  return expose === true && typeof status === "number" && status >= 400 && status < 500;
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, title, detail } = this.resolve(exception);

    if (status >= 500) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const problem: ProblemDetails = {
      type: "about:blank",
      title,
      status,
      detail,
      instance: request.url,
    };

    response.status(status).json({ error: problem } satisfies ApiErrorResponse);
  }

  private resolve(exception: unknown): { status: number; title: string; detail: string } {
    if (exception instanceof DomainError) {
      return {
        status: STATUS_BY_KIND[exception.kind],
        title: exception.name,
        detail: exception.message,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const detail =
        typeof response === "string"
          ? response
          : ((response as { message?: string | string[] }).message ?? exception.message);

      return {
        status,
        title: exception.constructor.name,
        detail: Array.isArray(detail) ? detail.join(", ") : detail,
      };
    }

    if (isExposedClientError(exception)) {
      return { status: exception.status, title: exception.name, detail: exception.message };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      title: "InternalServerError",
      detail: "An unexpected error occurred",
    };
  }
}
