import { ValidationError } from '@conduit/shared';

interface CronParts {
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
}

/**
 * Minimal cron expression parser.
 * Supports standard 5-part cron syntax (no seconds field).
 * Does not handle @reboot, @weekly etc. shorthand aliases.
 *
 * TODO: consider using a battle-tested library like node-cron for production use
 */
export class CronExpression {
  private readonly _parts: CronParts;
  private readonly _raw: string;

  constructor(expression: string) {
    this._raw = expression.trim();
    this._parts = this._parse(this._raw);
  }

  private _parse(expr: string): CronParts {
    const parts = expr.split(/\s+/);
    if (parts.length !== 5) {
      throw new ValidationError(
        `Invalid cron expression: expected 5 parts, got ${parts.length}`,
        { expression: expr },
      );
    }
    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
    return { minute, hour, dayOfMonth, month, dayOfWeek };
  }

  isValid(): boolean {
    try {
      this._validatePart(this._parts.minute, 0, 59, 'minute');
      this._validatePart(this._parts.hour, 0, 23, 'hour');
      this._validatePart(this._parts.dayOfMonth, 1, 31, 'dayOfMonth');
      this._validatePart(this._parts.month, 1, 12, 'month');
      this._validatePart(this._parts.dayOfWeek, 0, 7, 'dayOfWeek');
      return true;
    } catch {
      return false;
    }
  }

  private _validatePart(part: string, min: number, max: number, field: string): void {
    if (part === '*') return;
    if (part.includes('/')) {
      const [, step] = part.split('/');
      const stepVal = parseInt(step, 10);
      if (isNaN(stepVal) || stepVal < 1) {
        throw new ValidationError(`Invalid step in ${field}: ${part}`);
      }
      return;
    }
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      if (start < min || end > max || start > end) {
        throw new ValidationError(`Invalid range in ${field}: ${part}`);
      }
      return;
    }
    if (part.includes(',')) {
      part.split(',').forEach(v => this._validatePart(v, min, max, field));
      return;
    }
    const val = parseInt(part, 10);
    if (isNaN(val) || val < min || val > max) {
      throw new ValidationError(`Invalid value in ${field}: ${part} (must be ${min}-${max})`);
    }
  }

  /**
   * Computes the next date after `after` matching this cron expression.
   * Simple implementation iterating minute-by-minute (max 2 years of lookahead).
   * Not optimized for high-frequency calls — cache results where possible.
   */
  getNextDate(after: Date): Date {
    const next = new Date(after.getTime() + 60000);
    next.setSeconds(0, 0);

    const maxIterations = 525600 * 2; // 2 years in minutes
    for (let i = 0; i < maxIterations; i++) {
      if (this._matches(next)) return next;
      next.setMinutes(next.getMinutes() + 1);
    }

    throw new Error(`Cannot find next run for cron: ${this._raw}`);
  }

  private _matches(date: Date): boolean {
    const minute = date.getUTCMinutes();
    const hour = date.getUTCHours();
    const dom = date.getUTCDate();
    const month = date.getUTCMonth() + 1;
    const dow = date.getUTCDay();

    return (
      this._matchesPart(this._parts.minute, minute, 0, 59) &&
      this._matchesPart(this._parts.hour, hour, 0, 23) &&
      this._matchesPart(this._parts.dayOfMonth, dom, 1, 31) &&
      this._matchesPart(this._parts.month, month, 1, 12) &&
      this._matchesPart(this._parts.dayOfWeek, dow, 0, 6)
    );
  }

  private _matchesPart(part: string, value: number, _min: number, _max: number): boolean {
    if (part === '*') return true;
    if (part.includes('/')) {
      const [base, step] = part.split('/');
      const stepVal = parseInt(step, 10);
      const baseVal = base === '*' ? _min : parseInt(base, 10);
      return (value - baseVal) % stepVal === 0 && value >= baseVal;
    }
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      return value >= start && value <= end;
    }
    if (part.includes(',')) {
      return part.split(',').some(v => this._matchesPart(v, value, _min, _max));
    }
    return parseInt(part, 10) === value;
  }

  toString(): string {
    return this._raw;
  }

  getParts(): Readonly<CronParts> {
    return { ...this._parts };
  }

  describe(): string {
    const { minute, hour, dayOfMonth, month, dayOfWeek } = this._parts;
    if (minute === '0' && hour !== '*' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
      return `Every day at ${hour}:00 UTC`;
    }
    if (minute !== '*' && hour !== '*' && dayOfMonth === '*') {
      return `Daily at ${hour}:${minute.padStart(2, '0')} UTC`;
    }
    return `Custom: ${this._raw}`;
  }
}
