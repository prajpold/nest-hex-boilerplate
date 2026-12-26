import { Controller, Get, HttpStatus } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { HealthCheck, HealthCheckService, TypeOrmHealthIndicator } from "@nestjs/terminus";
import { SkipThrottle } from "@nestjs/throttler";

import {
  ApiDataResponse,
  ApiErrorResponse,
} from "@shared/infrastructure/http/decorators/api-envelope.decorator";
import { Public } from "@shared/infrastructure/http/decorators/public.decorator";

const healthSchema = (details: Record<string, { status: string }>) => ({
  type: "object",
  example: { status: "ok", info: details, error: {}, details },
});

@ApiTags("probes")
@Public()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly typeOrmIndicator: TypeOrmHealthIndicator,
  ) {}

  /** Checks no dependencies: an outage of the database must not restart healthy instances. */
  @Get("livez")
  @HealthCheck({ swaggerDocumentation: false })
  @ApiOperation({ summary: "Liveness probe: the process runs" })
  @ApiDataResponse(healthSchema({}), { description: "The instance is running" })
  live() {
    return this.health.check([]);
  }

  @Get("readyz")
  @HealthCheck({ swaggerDocumentation: false })
  @ApiOperation({ summary: "Readiness probe: the instance can handle requests" })
  @ApiDataResponse(healthSchema({ database: { status: "up" } }), {
    description: "The database is available",
  })
  @ApiErrorResponse(HttpStatus.SERVICE_UNAVAILABLE, "The database is not available")
  ready() {
    return this.health.check([() => this.typeOrmIndicator.pingCheck("database")]);
  }
}
