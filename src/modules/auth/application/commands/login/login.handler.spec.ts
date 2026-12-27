import { beforeEach, describe, expect, it, vi } from "vitest";

import { TokenPair } from "@modules/auth/application/ports/token-generator.port";
import { TokenIssuer } from "@modules/auth/application/services/token-issuer.service";
import { InvalidCredentialsError } from "@modules/auth/domain/errors/invalid-credentials.error";
import { PasswordHasherPort } from "@modules/users/application/ports/password-hasher.port";
import { User } from "@modules/users/domain/models/user.aggregate";
import { UserRepository } from "@modules/users/domain/ports/user.repository";
import { Email } from "@modules/users/domain/value-objects/email.vo";
import { HashedPassword } from "@modules/users/domain/value-objects/hashed-password.vo";

import { LoginCommand } from "./login.command";
import { LoginHandler } from "./login.handler";

describe("LoginHandler", () => {
  const findByEmail = vi.fn<UserRepository["findByEmail"]>();
  const compare = vi.fn<PasswordHasherPort["compare"]>();
  const issue = vi.fn<TokenIssuer["issue"]>();
  const tokens = { accessToken: "access", refreshToken: "refresh" } as TokenPair;
  const command = new LoginCommand("user@example.com", "password123");

  const handler = new LoginHandler(
    { save: vi.fn(), findById: vi.fn(), findByEmail, findAll: vi.fn() },
    { hash: vi.fn(), compare },
    { issue } as unknown as TokenIssuer,
  );

  const createUser = (): User =>
    User.register(Email.create(command.email), HashedPassword.fromHash("hashed-password"));

  beforeEach(() => {
    vi.resetAllMocks();
    issue.mockResolvedValue(tokens);
  });

  it("issues tokens to an active user with the correct password", async () => {
    const user = createUser();
    findByEmail.mockResolvedValue(user);
    compare.mockResolvedValue(true);

    expect(await handler.execute(command)).toBe(tokens);
    expect(compare).toHaveBeenCalledWith("password123", "hashed-password");
    expect(issue).toHaveBeenCalledWith(user.userId.toString());
  });

  it("also compares the password when the email is unknown", async () => {
    findByEmail.mockResolvedValue(null);
    compare.mockResolvedValue(false);

    await expect(handler.execute(command)).rejects.toThrow(InvalidCredentialsError);
    expect(compare).toHaveBeenCalledExactlyOnceWith("password123", null);
    expect(issue).not.toHaveBeenCalled();
  });

  it("refuses a wrong password and an inactive user", async () => {
    const user = createUser();
    findByEmail.mockResolvedValue(user);

    compare.mockResolvedValue(false);
    await expect(handler.execute(command)).rejects.toThrow(InvalidCredentialsError);

    user.deactivate();
    compare.mockResolvedValue(true);
    await expect(handler.execute(command)).rejects.toThrow(InvalidCredentialsError);
    expect(issue).not.toHaveBeenCalled();
  });
});
