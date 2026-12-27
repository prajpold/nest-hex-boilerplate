import { registerAs } from "@nestjs/config";

export default registerAs("app", () => ({
  env: process.env.NODE_ENV ?? "development",
  port: parseInt(process.env.PORT ?? "3000", 10),
  apiPrefix: process.env.API_PREFIX ?? "api",
  logLevel: process.env.LOG_LEVEL ?? "info",
}));
