import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";

import { configureApp } from "@shared/infrastructure/http/configure-app";

import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  configureApp(app);

  await app.listen(app.get(ConfigService).get<number>("app.port") ?? 3000);
}

void bootstrap();
