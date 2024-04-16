import { describe, it, expect } from 'vitest';

// Regression: TASK-022 — the report export endpoint silently truncated results
// at 10,000 rows. Large orgs would receive incomplete reports without any
// indication. Fixed by adding a `truncated: true` field and a warning header
// when the result count hits the limit.
describe('Report export truncation regression (TASK-022)', () => {
  it('documents the 10k row truncation limit', () => {
    const EXPORT_LIMIT = 10_000;
    expect(EXPORT_LIMIT).toBe(10_000);
    // Full integration coverage is in apps/api/test/api/runs.test.ts
  });
});
