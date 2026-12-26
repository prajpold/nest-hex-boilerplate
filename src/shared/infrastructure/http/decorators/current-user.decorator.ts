import { ExecutionContext, createParamDecorator } from "@nestjs/common";
import { Request } from "express";

export interface AuthenticatedUser {
  userId: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser =>
    ctx.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>().user,
);
