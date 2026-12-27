# caching Specification

## Purpose

Lets the application keep data for a limited time in a cache that all its instances share.

## Requirements

### Requirement: Entries with a limited lifetime

The system SHALL store every cache entry with a lifetime, SHALL share the entries between all instances, and SHALL NOT return an entry after its lifetime ends or after it is deleted.

#### Scenario: Valid entry

- **WHEN** one instance stores a value and another one reads the same key within the lifetime
- **THEN** the second instance gets the stored value

#### Scenario: Expired entry

- **WHEN** a key is read after the lifetime of its entry ends
- **THEN** the cache reports that there is no value

#### Scenario: Deleted entry

- **WHEN** a key is read after its entry was deleted
- **THEN** the cache reports that there is no value

### Requirement: Cache outage

The system SHALL treat an unavailable cache as an empty one, SHALL log a warning, and SHALL NOT fail an operation only because the cache is not available.

#### Scenario: Read during an outage

- **WHEN** a value is read while the cache server is not available
- **THEN** the cache reports that there is no value, and the log contains a warning

#### Scenario: Write during an outage

- **WHEN** a value is stored or deleted while the cache server is not available
- **THEN** the operation ends without an error, and the log contains a warning
