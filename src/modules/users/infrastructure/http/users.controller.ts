import { Body, Controller, Get, HttpStatus, Param, Post, Query } from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from "@nestjs/swagger";

import { RequirePermissions } from "@modules/permissions/infrastructure/http/decorators/require-permissions.decorator";
import { RegisterUserCommand } from "@modules/users/application/commands/register-user/register-user.command";
import { GetUserByIdQuery } from "@modules/users/application/queries/get-user-by-id/get-user-by-id.query";
import { ListUsersQuery } from "@modules/users/application/queries/list-users/list-users.query";
import {
  ApiDataResponse,
  ApiErrorResponse,
  ApiPaginatedResponse,
} from "@shared/infrastructure/http/decorators/api-envelope.decorator";
import { Public } from "@shared/infrastructure/http/decorators/public.decorator";
import { PaginatedResult, PaginationParams } from "@shared/kernel/pagination";

import { RegisterUserRequestDto } from "./dto/register-user.request.dto";
import { RegisteredUserResponseDto } from "./dto/registered-user.response.dto";
import { UserResponseDto } from "./dto/user.response.dto";

@ApiTags("users")
@Controller("users")
export class UsersController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Public()
  @Post()
  @ApiOperation({ summary: "Register a new user" })
  @ApiDataResponse(RegisteredUserResponseDto, {
    status: HttpStatus.CREATED,
    description: "User registered successfully",
  })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, "Invalid registration payload")
  @ApiErrorResponse(HttpStatus.CONFLICT, "A user with this email already exists")
  async register(@Body() dto: RegisterUserRequestDto): Promise<RegisteredUserResponseDto> {
    return {
      id: await this.commandBus.execute(new RegisterUserCommand(dto.email, dto.password)),
    };
  }

  @RequirePermissions("users:read")
  @Get(":id")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get user by id" })
  @ApiParam({ name: "id", description: "User UUID v7", format: "uuid" })
  @ApiDataResponse(UserResponseDto, { description: "User data" })
  @ApiErrorResponse(HttpStatus.UNAUTHORIZED, "Missing or invalid access token")
  @ApiErrorResponse(HttpStatus.FORBIDDEN, "Missing permission users:read")
  @ApiErrorResponse(HttpStatus.NOT_FOUND, "User not found")
  getOne(@Param("id") id: string): Promise<UserResponseDto> {
    return this.queryBus.execute(new GetUserByIdQuery(id));
  }

  @RequirePermissions("users:read")
  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get paginated list of users" })
  @ApiQuery({ name: "page", required: false, type: Number, minimum: 1, example: 1 })
  @ApiQuery({ name: "limit", required: false, type: Number, minimum: 1, example: 20 })
  @ApiPaginatedResponse(UserResponseDto, { description: "Paginated users data" })
  @ApiErrorResponse(HttpStatus.UNAUTHORIZED, "Missing or invalid access token")
  @ApiErrorResponse(HttpStatus.FORBIDDEN, "Missing permission users:read")
  list(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ): Promise<PaginatedResult<UserResponseDto>> {
    const params = new PaginationParams(
      page ? parseInt(page, 10) : undefined,
      limit ? parseInt(limit, 10) : undefined,
    );
    return this.queryBus.execute(new ListUsersQuery(params));
  }
}
