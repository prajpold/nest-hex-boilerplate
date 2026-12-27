import { Inject } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { UserDto } from "@modules/users/application/dto/user.dto";
import { UserNotFoundError } from "@modules/users/domain/errors/user-not-found.error";
import { type UserRepository } from "@modules/users/domain/ports/user.repository";
import { USER_REPOSITORY } from "@modules/users/users.tokens";

import { GetUserByIdQuery } from "./get-user-by-id.query";

@QueryHandler(GetUserByIdQuery)
export class GetUserByIdHandler implements IQueryHandler<GetUserByIdQuery> {
  constructor(@Inject(USER_REPOSITORY) private readonly userRepository: UserRepository) {}

  async execute(query: GetUserByIdQuery): Promise<UserDto> {
    const user = await this.userRepository.findById(query.userId);

    if (!user) {
      throw new UserNotFoundError(query.userId);
    }

    return UserDto.fromDomain(user);
  }
}
