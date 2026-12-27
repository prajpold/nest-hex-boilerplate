# auth-sessions Specification

## Purpose

Covers how users log in, stay logged in with refresh tokens and log out.

## Requirements

### Requirement: Login

The system SHALL issue an access token and a refresh token to an active user with correct credentials and SHALL answer login attempts with wrong credentials or of an inactive user with the same 401 error.

#### Scenario: Correct credentials

- **WHEN** an active user sends the correct email and password
- **THEN** the system returns status 200 with accessToken and refreshToken in data

#### Scenario: Wrong credentials

- **WHEN** a client sends an unknown email or a wrong password
- **THEN** the system returns status 401

#### Scenario: Inactive user

- **WHEN** an inactive user sends the correct email and password
- **THEN** the system returns the same 401 error as for wrong credentials

#### Scenario: Response time of an unknown email

- **WHEN** a client sends an unknown email
- **THEN** the system does the same password hashing work as for a known email with a wrong password

### Requirement: Separate token purposes

The system SHALL accept only access tokens for access to protected endpoints.

#### Scenario: Refresh token used as an access token

- **WHEN** a client sends a refresh token as the bearer token to a protected endpoint
- **THEN** the system returns status 401

### Requirement: Token refresh

The system SHALL exchange a valid refresh token of an active user for a new pair of tokens, and each refresh token SHALL work only once and only within its configured lifetime.

#### Scenario: Valid refresh token

- **WHEN** a client sends a valid refresh token
- **THEN** the system returns status 200 with a new access token and a new refresh token in data

#### Scenario: Token already used

- **WHEN** a client sends a refresh token that was already used, also when two such requests arrive at the same time
- **THEN** the system accepts the token at most once and otherwise returns status 401

#### Scenario: Expired token or inactive user

- **WHEN** a client sends an expired refresh token or a token of an inactive user
- **THEN** the system returns status 401

### Requirement: Logout

The system SHALL revoke the refresh token sent to logout and SHALL give the same answer whether or not the token was valid.

#### Scenario: Logout with a valid token

- **WHEN** a client logs out with a valid refresh token
- **THEN** the system returns status 204 and the token can no longer be used

#### Scenario: Logout with an unknown token

- **WHEN** a client logs out with an unknown refresh token
- **THEN** the system returns status 204
