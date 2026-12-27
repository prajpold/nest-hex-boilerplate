# background-jobs Specification

## Purpose

Lets the application run work outside of a request, with automatic retries and visible failures.

## Requirements

### Requirement: Retry of failed jobs

The system SHALL run background jobs independently of the code that added them, and SHALL by default attempt a failing job up to 3 times with a growing delay between the attempts.

#### Scenario: Successful job

- **WHEN** the application adds a job
- **THEN** the system runs the job in the background with the data it was added with

#### Scenario: Temporary failure

- **WHEN** a job fails twice and would succeed on the third attempt
- **THEN** the system runs it a third time and marks it as completed

#### Scenario: Permanent failure

- **WHEN** a job fails on all 3 attempts
- **THEN** the system stops running it and keeps it as failed

### Requirement: Logging of failed jobs

The system SHALL log every failed attempt of a job with the queue, the name and the id of the job and the error, and SHALL NOT add the job data to this log entry.

#### Scenario: Failed attempt

- **WHEN** an attempt of a job fails
- **THEN** the log contains an entry with the queue, the job name, the job id and the error, without the job data

### Requirement: Shutdown with running jobs

The system SHALL finish the jobs that are running before it closes its connections during a normal shutdown.

#### Scenario: Stop during a job

- **WHEN** the application receives a stop signal while a job is running
- **THEN** the job finishes before the application stops, and no new job starts in this instance
