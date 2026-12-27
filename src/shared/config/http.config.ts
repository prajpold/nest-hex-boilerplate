import { registerAs } from "@nestjs/config";

import { parseList } from "./list";

export default registerAs("http", () => ({
  corsOrigins: parseList(process.env.CORS_ORIGINS ?? ""),
  throttleTtlSeconds: parseInt(process.env.THROTTLE_TTL_SECONDS ?? "60", 10),
  throttleLimit: parseInt(process.env.THROTTLE_LIMIT ?? "100", 10),
  trustProxyHops: parseInt(process.env.TRUST_PROXY_HOPS ?? "0", 10),
}));
