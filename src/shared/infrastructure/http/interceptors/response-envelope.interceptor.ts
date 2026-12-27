import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from "@nestjs/common";
import { Response } from "express";
import { Observable, map } from "rxjs";

import { ApiResponse, PaginatedApiResponse } from "@shared/kernel/api-response";
import { PaginatedResult } from "@shared/kernel/pagination";

type Envelope = ApiResponse<unknown> | PaginatedApiResponse<unknown>;

/** Puts the value that a controller returns into the common envelope. */
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<Envelope | StreamableFile | undefined> {
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((value) => {
        if (response.statusCode === HttpStatus.NO_CONTENT) {
          return undefined;
        }
        if (value instanceof StreamableFile) {
          return value;
        }
        if (value instanceof PaginatedResult) {
          return { data: value.items, meta: value.meta };
        }
        return { data: value ?? null };
      }),
    );
  }
}
