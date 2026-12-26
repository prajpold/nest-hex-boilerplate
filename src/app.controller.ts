import { Controller, Get, HttpStatus } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation } from "@nestjs/swagger";

import {
  ApiDataResponse,
  ApiErrorResponse,
} from "@shared/infrastructure/http/decorators/api-envelope.decorator";

import { AppService } from "./app.service";

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get a greeting" })
  @ApiDataResponse({ type: "string", example: "Hello World!" }, { description: "Greeting" })
  @ApiErrorResponse(HttpStatus.UNAUTHORIZED, "Missing or invalid access token")
  getHello(): string {
    return this.appService.getHello();
  }
}
