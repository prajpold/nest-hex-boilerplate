import { Controller, Get } from "@nestjs/common";
import { HealthCheck, HealthCheckService, TypeOrmHealthIndicator } from "@nestjs/terminus";

import { Public } from "@modules/auth/infrastructure/http/decorators/public.decorator";

@Public()
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly typeOrmIndicator: TypeOrmHealthIndicator,
  ) {}

  /** Checks no dependencies: an outage of the database must not restart healthy instances. */
  @Get("livez")
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get("readyz")
  @HealthCheck()
  ready() {
    return this.health.check([() => this.typeOrmIndicator.pingCheck("database")]);
  }
}
