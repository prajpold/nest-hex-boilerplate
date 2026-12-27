# user-accounts Specification

## Purpose

Covers the registration of users and access to the data of their accounts.

## Requirements

### Requirement: User registration

The system SHALL register a user with a unique email and the default role as one operation and SHALL return the id of the user as a string.

#### Scenario: Successful registration

- **WHEN** a client registers with a new email and a valid password
- **THEN** the system returns status 201 with data.id as a UUID string, and the user has the default role

#### Scenario: Email already used

- **WHEN** a client registers with an email that is already used, also when two such requests arrive at the same time
- **THEN** the system returns status 409 and keeps only one account

#### Scenario: Role cannot be assigned

- **WHEN** assigning the default role fails
- **THEN** the registration fails and no account is stored

### Requirement: Access to user data

The system SHALL return the list of users and a user selected by id only to clients with the users:read permission, and registration SHALL NOT give this permission.

#### Scenario: Newly registered user

- **WHEN** a newly registered user asks for the list of users or for a user by id
- **THEN** the system returns status 403 without any user data

#### Scenario: User with the permission

- **WHEN** a user whose role has users:read asks for the list of users
- **THEN** the system returns status 200 with the users

### Requirement: Reading the own account

The system SHALL return the data of the own account at /users/me under the API prefix to every client with a valid access token, without requiring any permission.

#### Scenario: Newly registered user

- **WHEN** a newly registered user logs in and asks for the own account
- **THEN** the system returns status 200 with the id, email and isActive of this user in data

#### Scenario: Missing access token

- **WHEN** a client asks for the own account without a valid access token
- **THEN** the system returns status 401

### Requirement: Reading a user

The system SHALL return the data of a user selected by id to a client with the users:read permission.

#### Scenario: Existing user

- **WHEN** a permitted client asks for an existing user
- **THEN** the system returns status 200 with id, email and isActive in data

#### Scenario: Malformed id

- **WHEN** a permitted client sends an id that is not a UUID v7
- **THEN** the system returns status 400

#### Scenario: Unknown id

- **WHEN** a permitted client asks for a user that does not exist
- **THEN** the system returns status 404
