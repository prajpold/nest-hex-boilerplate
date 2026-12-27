import { IncomingMessage, ServerResponse } from "http";
import { DestinationStream } from "pino";
import { HttpLogger, pinoHttp } from "pino-http";

import { PROBE_PATHS } from "@shared/infrastructure/health/probe-paths";

import { REQUEST_ID_HEADER, resolveRequestId } from "./request-id";

const isProbe = ({ url = "" }: IncomingMessage): boolean =>
  PROBE_PATHS.includes(url.split("?")[0].slice(1));

/** Logs every finished request as JSON, without its body. Successful probes are skipped. */
export const createRequestLogger = (level: string, destination: DestinationStream): HttpLogger =>
  pinoHttp<IncomingMessage, ServerResponse>(
    {
      level,
      genReqId: (request: IncomingMessage, response: ServerResponse) => {
        const id = resolveRequestId(request.headers[REQUEST_ID_HEADER.toLowerCase()]);
        response.setHeader(REQUEST_ID_HEADER, id);
        return id;
      },
      customLogLevel: (request, response, error) => {
        if (error || response.statusCode >= 500) {
          return "error";
        }
        if (response.statusCode >= 400) {
          return "warn";
        }
        return isProbe(request) ? "silent" : "info";
      },
      redact: {
        paths: [
          "req.headers.authorization",
          'req.headers["proxy-authorization"]',
          "req.headers.cookie",
          'res.headers["set-cookie"]',
        ],
        remove: true,
      },
    },
    destination,
  );
