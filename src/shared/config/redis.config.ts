import { registerAs } from "@nestjs/config";

export default registerAs("redis", () => ({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT ?? "6379", 10),
  // Empty means that the server has no password. The client must not try to log in then.
  password: process.env.REDIS_PASSWORD || undefined,
}));
