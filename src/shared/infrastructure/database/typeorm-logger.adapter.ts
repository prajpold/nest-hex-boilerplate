import { Logger } from "@nestjs/common";
import { AbstractLogger, LogLevel, LogMessage } from "typeorm";

/**
 * Sends the logs of TypeORM to the application logger, so they are JSON and have the request id.
 * Leaves out the query parameters, because they contain personal data and hashes.
 */
export class TypeOrmLogger extends AbstractLogger {
  private readonly logger = new Logger("TypeORM");

  protected writeLog(
    level: LogLevel,
    logMessage: LogMessage | string | number | (LogMessage | string | number)[],
  ): void {
    const messages = this.prepareLogMessages(logMessage, {
      appendParameterAsComment: false,
      highlightSql: false,
    });

    for (const { type = level, message } of messages) {
      if (type.includes("error")) {
        this.logger.error(message);
      } else if (type === "warn" || type === "query-slow") {
        this.logger.warn(message);
      } else {
        this.logger.log(message);
      }
    }
  }
}
