# ADR 003 — Execution State Machine

**Date:** 2022-07-14  
**Status:** Accepted  
**Author:** Kira Halvorsen

## Context

In v0.1 and v0.2, execution status was updated via direct SQL `UPDATE` statements without any validation of the transition being made. This led to several production incidents:

- An execution that was already `completed` was re-marked as `running` by a late-arriving worker heartbeat, causing duplicate downstream processing
- A `cancelled` execution was picked up again by a rescheduled worker because we didn't check the status before starting
- Audit trails were inconsistent because invalid transitions were silently accepted

## Decision

Introduce explicit **status state machines** for `Execution` and `Job` entities, enforced at the domain level in `@conduit/domain`.

Valid transitions:

### Execution
```
pending → running → completed
pending → running → failed
pending → running → cancelled
pending → cancelled
failed → pending (retry)
```

### Job
```
pending → queued → running → completed
pending → queued → running → failed → queued (retry)
pending → skipped
```

The `ExecutionStatus` and `JobStatus` value objects throw `InvalidStatusTransitionError` on illegal transitions. All status updates must go through the domain entity, not raw SQL.

## Consequences

**Positive:**
- Impossible to reach invalid states through normal code paths
- Invalid transitions surface immediately in tests rather than silently corrupting data
- Audit trails are now trustworthy because only valid state changes are persisted

**Negative:**
- More verbose: every status change requires loading the entity, calling the transition method, and persisting it
- Slightly higher DB load due to SELECT-then-UPDATE patterns
- Migration of existing data required backfilling rows that had invalid states (3 rows found in prod)

## Notes

The v1 API bypasses the domain state machine in some edge cases for backward compatibility (ADR-004). This is a known compromise and will not be extended.
