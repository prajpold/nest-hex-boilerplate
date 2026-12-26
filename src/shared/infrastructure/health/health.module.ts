import { Logger, Module } from "@nestjs/common";
import { TerminusModule } from "@nestjs/terminus";

import { HealthController } from "./health.controller";

@Module({
  // The default logger of Terminus writes plain text and bypasses the application logger.
  imports: [TerminusModule.forRoot({ logger: Logger })],
  controllers: [HealthController],
})
export class HealthModule {}
