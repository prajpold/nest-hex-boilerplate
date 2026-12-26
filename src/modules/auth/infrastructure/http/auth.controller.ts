import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { CommandBus } from "@nestjs/cqrs";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { LoginCommand } from "@modules/auth/application/commands/login/login.command";
import {
  ApiDataResponse,
  ApiErrorResponse,
} from "@shared/infrastructure/http/decorators/api-envelope.decorator";
import { Public } from "@shared/infrastructure/http/decorators/public.decorator";

import { LoginRequestDto } from "./dto/login.request.dto";
import { TokenPairResponseDto } from "./dto/token-pair.response.dto";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly commandBus: CommandBus) {}

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Log in and receive access and refresh tokens" })
  @ApiDataResponse(TokenPairResponseDto, { description: "Authentication successful" })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, "Invalid request payload")
  @ApiErrorResponse(HttpStatus.UNAUTHORIZED, "Invalid email or password")
  login(@Body() dto: LoginRequestDto): Promise<TokenPairResponseDto> {
    return this.commandBus.execute(new LoginCommand(dto.email, dto.password));
  }
}
