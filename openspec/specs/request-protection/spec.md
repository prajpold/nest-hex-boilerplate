# request-protection Specification

## Purpose

Protects the HTTP interface against excessive requests and unwanted access from browsers.

## Requirements

### Requirement: Rate limiting

The system SHALL limit the number of requests from one client address in a time window, SHALL use a stricter limit for login, token refresh and registration, and SHALL NOT limit the liveness and readiness probes.

#### Scenario: Too many logins

- **WHEN** one client address sends an 11th login request within 60 seconds
- **THEN** the system returns status 429

#### Scenario: General limit

- **WHEN** one client address exceeds the configured general limit within the time window
- **THEN** the system returns status 429

#### Scenario: Frequent probes

- **WHEN** a client calls a probe more often than the general limit allows
- **THEN** the system still returns the status of the probe

### Requirement: Browser security

The system SHALL send security headers with its responses and SHALL allow cross-origin access only to the configured origins.

#### Scenario: Security headers

- **WHEN** a client calls any endpoint
- **THEN** the response contains X-Content-Type-Options with the value nosniff

#### Scenario: Allowed origin

- **WHEN** a browser sends a request from a configured origin
- **THEN** the response allows this origin

#### Scenario: Other origin

- **WHEN** a browser sends a request from an origin that is not configured
- **THEN** the response does not allow this origin
