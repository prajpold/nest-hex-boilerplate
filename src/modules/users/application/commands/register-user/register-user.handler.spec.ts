import { EventPublisher } from "@nestjs/cqrs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RoleAssignerPort } from "@modules/permissions/domain/ports/role-assigner.port";
import { PasswordHasherPort } from "@modules/users/application/ports/password-hasher.port";
import { UserAlreadyExistsError } from "@modules/users/domain/errors/user-already-exists.error";
import { User } from "@modules/users/domain/models/user.aggregate";
import { UserRepository } from "@modules/users/domain/ports/user.repository";
import { Email } from "@modules/users/domain/value-objects/email.vo";
import { HashedPassword } from "@modules/users/domain/value-objects/hashed-password.vo";
import { TransactionRunner } from "@shared/application/ports/transaction-runner.port";

import { RegisterUserCommand } from "./register-user.command";
import { RegisterUserHandler } from "./register-user.handler";

describe("RegisterUserHandler", () => {
  let handler: RegisterUserHandler;
  let userRepository: UserRepository;
  let passwordHasher: PasswordHasherPort;
  let saveMock: ReturnType<typeof vi.fn<(user: User) => Promise<void>>>;
  let findByEmailMock: ReturnType<typeof vi.fn<(email: Email) => Promise<User | null>>>;
  let assignDefaultRoleMock: ReturnType<typeof vi.fn<(userId: string) => Promise<void>>>;
  let steps: string[];
  let hashMock: ReturnType<typeof vi.fn<(plainPassword: string) => Promise<string>>>;

  beforeEach(() => {
    saveMock = vi.fn<(user: User) => Promise<void>>();
    findByEmailMock = vi.fn<(email: Email) => Promise<User | null>>().mockResolvedValue(null);
    hashMock = vi
      .fn<(plainPassword: string) => Promise<string>>()
      .mockResolvedValue("hashed-password");

    userRepository = {
      save: saveMock,
      findById: vi.fn(),
      findByEmail: findByEmailMock,
      findAll: vi.fn(),
    };

    passwordHasher = {
      hash: hashMock,
      compare: vi.fn(),
    };

    steps = [];
    assignDefaultRoleMock = vi
      .fn<(userId: string) => Promise<void>>()
      .mockImplementation(async () => void steps.push("role assigned"));

    const transactionRunner: TransactionRunner = {
      run: async (work) => {
        const result = await work();
        steps.push("committed");
        return result;
      },
    };

    const publisher = {
      mergeObjectContext: vi.fn((user: User) => {
        user.publishAll = (events) => void steps.push(...events.map((e) => e.constructor.name));
        return user;
      }),
    };

    handler = new RegisterUserHandler(
      userRepository,
      passwordHasher,
      { assignDefaultRole: assignDefaultRoleMock } satisfies RoleAssignerPort,
      transactionRunner,
      publisher as unknown as EventPublisher,
    );
  });

  it("registers a new user and returns their id", async () => {
    const command = new RegisterUserCommand("new@example.com", "password123");

    const userId = await handler.execute(command);

    expect(userId).toBeTypeOf("string");
    expect(hashMock).toHaveBeenCalledWith("password123");
    expect(saveMock).toHaveBeenCalledOnce();
  });

  it("publishes the event only after the transaction is committed", async () => {
    await handler.execute(new RegisterUserCommand("new@example.com", "password123"));

    expect(steps).toEqual(["role assigned", "committed", "UserRegisteredEvent"]);
  });

  it("publishes no event when assigning the role fails", async () => {
    assignDefaultRoleMock.mockRejectedValue(new Error("no default role"));

    await expect(
      handler.execute(new RegisterUserCommand("new@example.com", "password123")),
    ).rejects.toThrow("no default role");
    expect(saveMock).toHaveBeenCalledOnce();
    expect(steps).toEqual([]);
  });

  it("throws UserAlreadyExistsError if email is taken", async () => {
    const existingUser = User.register(
      Email.create("taken@example.com"),
      HashedPassword.fromHash("hashed-password"),
    );
    findByEmailMock.mockResolvedValue(existingUser);

    const command = new RegisterUserCommand("taken@example.com", "password123");

    await expect(handler.execute(command)).rejects.toThrow(UserAlreadyExistsError);
    expect(hashMock).not.toHaveBeenCalled();
    expect(saveMock).not.toHaveBeenCalled();
  });
});
