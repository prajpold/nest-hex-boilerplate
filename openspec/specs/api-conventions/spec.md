# api-conventions Specification

## Purpose

Defines the URL, response and error conventions that all HTTP endpoints of the application share.

## Requirements

### Requirement: Configurable API prefix

The system SHALL serve all endpoints except the liveness and readiness probes under the configured API prefix, which is api by default.

#### Scenario: Endpoint under the prefix

- **WHEN** a client calls POST /api/auth/login with the default configuration
- **THEN** the login endpoint handles the request

#### Scenario: Probe without the prefix

- **WHEN** a client calls GET /readyz
- **THEN** the system returns the readiness status

### Requirement: Response envelope

The system SHALL return the result of every successful JSON response, including the probes, in the top-level field data.

#### Scenario: Single result

- **WHEN** a request that returns one result succeeds
- **THEN** the body is an object with the result in data

#### Scenario: No content

- **WHEN** a request succeeds with status 204
- **THEN** the response has no body

### Requirement: Error responses

The system SHALL return every error as JSON in the top-level field error with the fields type, title, status, detail and instance, and with a response status that matches the kind of the error.

#### Scenario: Shape of an error

- **WHEN** a request fails
- **THEN** the body contains error with type, title, status, detail and instance, and does not contain data

#### Scenario: Conflict with existing data

- **WHEN** a request breaks a uniqueness rule
- **THEN** the system returns status 409

#### Scenario: Missing resource

- **WHEN** a request asks for a resource that does not exist
- **THEN** the system returns status 404

#### Scenario: Unreadable request body

- **WHEN** a client sends a body that is too large or has an unsupported charset or encoding
- **THEN** the system returns status 413 for the size and 415 for the charset or encoding

#### Scenario: Unexpected failure

- **WHEN** an unexpected error occurs while a request is handled
- **THEN** the system returns status 500 without internal details

### Requirement: Pagination of lists

The system SHALL accept page from 1 and limit from 1 to 100 on paginated lists, SHALL use page 1 and limit 20 by default, and SHALL return the items in data and the page information in meta.

#### Scenario: Default page

- **WHEN** a client asks for a list without page and limit
- **THEN** the system returns at most 20 items and meta with page, limit, totalItems and totalPages

#### Scenario: Invalid page parameters

- **WHEN** a client sends limit=101, limit=0 or page=abc
- **THEN** the system returns status 400
