import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { ThrottlerModuleOptions, seconds } from "@nestjs/throttler";

import { STRICT_RATE_LIMIT_KEY } from "./decorators/strict-rate-limit.decorator";

const STRICT_LIMIT = 10;
const STRICT_TTL_SECONDS = 60;

const reflector = new Reflector();

export const buildThrottlerOptions = (config: ConfigService): ThrottlerModuleOptions => [
  {
    name: "default",
    ttl: seconds(config.getOrThrow<number>("http.throttleTtlSeconds")),
    limit: config.getOrThrow<number>("http.throttleLimit"),
    // One counter for all routes. The library counts every route separately by default.
    generateKey: (_context, clientAddress) => clientAddress,
  },
  {
    name: "strict",
    ttl: seconds(STRICT_TTL_SECONDS),
    limit: STRICT_LIMIT,
    skipIf: (context) => !reflector.get<boolean>(STRICT_RATE_LIMIT_KEY, context.getHandler()),
  },
];
