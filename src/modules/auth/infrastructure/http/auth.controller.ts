import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { CommandBus } from "@nestjs/cqrs";
import { ApiNoContentResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { LoginCommand } from "@modules/auth/application/commands/login/login.command";
import { LogoutCommand } from "@modules/auth/application/commands/logout/logout.command";
import { RefreshCommand } from "@modules/auth/application/commands/refresh/refresh.command";
import {
  ApiDataResponse,
  ApiErrorResponse,
} from "@shared/infrastructure/http/decorators/api-envelope.decorator";
import { Public } from "@shared/infrastructure/http/decorators/public.decorator";
import { StrictRateLimit } from "@shared/infrastructure/http/decorators/strict-rate-limit.decorator";

import { LoginRequestDto } from "./dto/login.request.dto";
import { RefreshTokenRequestDto } from "./dto/refresh-token.request.dto";
import { TokenPairResponseDto } from "./dto/token-pair.response.dto";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly commandBus: CommandBus) {}

  @Public()
  @StrictRateLimit()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Log in and receive access and refresh tokens" })
  @ApiDataResponse(TokenPairResponseDto, { description: "Authentication successful" })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, "Invalid request payload")
  @ApiErrorResponse(HttpStatus.UNAUTHORIZED, "Invalid email or password")
  login(@Body() dto: LoginRequestDto): Promise<TokenPairResponseDto> {
    return this.commandBus.execute(new LoginCommand(dto.email, dto.password));
  }

  @Public()
  @StrictRateLimit()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Exchange a refresh token for a new pair of tokens" })
  @ApiDataResponse(TokenPairResponseDto, { description: "New tokens, the old one is revoked" })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, "Invalid request payload")
  @ApiErrorResponse(HttpStatus.UNAUTHORIZED, "Refresh token is invalid, used or expired")
  refresh(@Body() dto: RefreshTokenRequestDto): Promise<TokenPairResponseDto> {
    return this.commandBus.execute(new RefreshCommand(dto.refreshToken));
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Revoke a refresh token" })
  @ApiNoContentResponse({ description: "Logged out, also when the token was not valid" })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, "Invalid request payload")
  logout(@Body() dto: RefreshTokenRequestDto): Promise<void> {
    return this.commandBus.execute(new LogoutCommand(dto.refreshToken));
  }
}
