import { HttpStatus, SetMetadata, applyDecorators } from "@nestjs/common";

import { ApiErrorResponse } from "./api-envelope.decorator";

export const STRICT_RATE_LIMIT_KEY = "strictRateLimit";

/** Adds a limit of 10 requests per 60 seconds for routes that check or create credentials. */
export const StrictRateLimit = () =>
  applyDecorators(
    SetMetadata(STRICT_RATE_LIMIT_KEY, true),
    ApiErrorResponse(HttpStatus.TOO_MANY_REQUESTS, "Too many requests from this client address"),
  );
