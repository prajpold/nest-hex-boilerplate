# health-checks Specification

## Purpose

Tells the platform whether an instance is running and whether it can handle requests.

## Requirements

### Requirement: Liveness and readiness

The system SHALL offer a public liveness probe at /livez that does not depend on other services and a public readiness probe at /readyz that checks the database.

#### Scenario: Everything works

- **WHEN** the database is available and a client calls either probe
- **THEN** the system returns status 200

#### Scenario: Database unavailable

- **WHEN** the database is not available
- **THEN** GET /readyz returns status 503 and GET /livez returns status 200
