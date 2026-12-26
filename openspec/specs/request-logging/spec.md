# request-logging Specification

## Purpose

Makes it possible to follow one request through the logs without exposing secrets.

## Requirements

### Requirement: Request identifier

The system SHALL give each request an identifier, return it in the X-Request-Id header and include it in the log entries of the request.

#### Scenario: Identifier from the client

- **WHEN** a client sends a valid X-Request-Id
- **THEN** the response and the log entries contain the same identifier

#### Scenario: Missing or invalid identifier

- **WHEN** a client sends no X-Request-Id or an invalid one
- **THEN** the system generates a new identifier and returns it

### Requirement: Secrets in request logs

The system SHALL write request logs as JSON and SHALL NOT write request bodies, authorization headers or cookies to them.

#### Scenario: Request with a token

- **WHEN** a client sends a request with a bearer token
- **THEN** the log entry of the request is valid JSON and does not contain the token

#### Scenario: Login request

- **WHEN** a client sends a login request
- **THEN** the request log does not contain the password
