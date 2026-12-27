import { randomUUID } from "crypto";

export const REQUEST_ID_HEADER = "X-Request-Id";

const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

/**
 * Reuses the id of the client only when it is safe to write to logs and headers. Otherwise
 * generates a new one.
 */
export const resolveRequestId = (header: string | string[] | undefined): string =>
  typeof header === "string" && VALID_REQUEST_ID.test(header) ? header : randomUUID();
