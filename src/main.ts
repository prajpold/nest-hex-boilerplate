import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";

import { configureApp } from "@shared/infrastructure/http/configure-app";

import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  configureApp(app);

  await app.listen(app.get(ConfigService).get<number>("app.port") ?? 3000);
}

void bootstrap();
