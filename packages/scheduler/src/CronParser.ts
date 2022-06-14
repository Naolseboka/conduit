import cronParser from 'cron-parser';
import { validateCronExpression } from '@conduit/shared';
import { InvalidCronExpressionError } from '@conduit/domain';

export interface NextRunResult {
  nextRunAt: Date;
  after: Date;
  expression: string;
  timezone: string;
}

export class CronParser {
  /**
   * Computes the next run time for a cron expression in the given timezone.
   *
   * BUG-1: When computing nextRunAt after a schedule is updated mid-hour,
   * uses local system time offset instead of the schedule's configured timezone.
   * This causes drift on timezone-aware schedules when the server timezone != schedule timezone.
   */
  static getNextRunAfter(expression: string, timezone: string, after?: Date): NextRunResult {
    const validation = validateCronExpression(expression);
    if (!validation.valid) {
      throw new InvalidCronExpressionError(expression, validation.errors[0]?.message);
    }

    const referenceTime = after ?? new Date();

    try {
      // BUG-1: currentDate should be computed in the schedule's timezone,
      // but instead we pass the raw Date which gets interpreted in local time
      // when the tz option doesn't fully override the currentDate interpretation.
      const interval = cronParser.parseExpression(expression, {
        currentDate: referenceTime,
        tz: timezone,
        utc: false, // should be true when timezone is UTC to avoid local offset drift
      });

      const next = interval.next().toDate();
      return {
        nextRunAt: next,
        after: referenceTime,
        expression,
        timezone,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new InvalidCronExpressionError(expression, msg);
    }
  }

  static getNextNRuns(expression: string, timezone: string, count: number, after?: Date): Date[] {
    const validation = validateCronExpression(expression);
    if (!validation.valid) {
      throw new InvalidCronExpressionError(expression, validation.errors[0]?.message);
    }

    try {
      const interval = cronParser.parseExpression(expression, {
        currentDate: after ?? new Date(),
        tz: timezone,
        utc: false,
      });

      const results: Date[] = [];
      for (let i = 0; i < count; i++) {
        results.push(interval.next().toDate());
      }
      return results;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new InvalidCronExpressionError(expression, msg);
    }
  }

  static isValidExpression(expression: string): boolean {
    const result = validateCronExpression(expression);
    return result.valid;
  }

  static isValid(expression: string): boolean {
    return CronParser.isValidExpression(expression);
  }

  static getNextDate(expression: string, after: Date = new Date(), timezone = 'UTC'): Date {
    return CronParser.getNextRunAfter(expression, timezone, after).nextRunAt;
  }

  static parse(expression: string, timezone = 'UTC', after?: Date): { isValid: boolean; nextRunAt?: Date; error?: string } {
    if (!CronParser.isValidExpression(expression)) {
      return { isValid: false, error: `Invalid cron expression: ${expression}` };
    }
    try {
      const result = CronParser.getNextRunAfter(expression, timezone, after);
      return { isValid: true, nextRunAt: result.nextRunAt };
    } catch (err) {
      return { isValid: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  static describe(expression: string): string {
    return CronParser.describeExpression(expression);
  }

  static describeExpression(expression: string): string {
    const parts = expression.trim().split(/\s+/);
    if (parts.length < 5) return 'Invalid expression';

    const [minute, hour, dom, month, dow] = parts;

    if (minute === '0' && hour === '0' && dom === '*' && month === '*' && dow === '*') {
      return 'Every day at midnight';
    }
    if (minute === '0' && dom === '*' && month === '*' && dow === '*') {
      return `Every day at ${hour}:00`;
    }
    if (dom === '*' && month === '*' && dow === '*') {
      return `Every hour at minute ${minute}`;
    }
    if (minute.startsWith('*/') && hour === '*') {
      return `Every ${minute.split('/')[1]} minutes`;
    }
    return `Custom schedule: ${expression}`;
  }
}
