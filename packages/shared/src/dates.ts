/**
 * Date utility functions for Conduit.
 * NOTE: Be careful with timezone handling — several consumers assume UTC input.
 * See ADR-005 for the analytics aggregation timezone decisions.
 */

export function toISOString(date: Date | string | number): string {
  return new Date(date).toISOString();
}

export function fromISOString(str: string): Date {
  return new Date(str);
}

export function nowUTC(): Date {
  return new Date();
}

export function addSeconds(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * 1000);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function diffMs(a: Date, b: Date): number {
  return a.getTime() - b.getTime();
}

export function diffSeconds(a: Date, b: Date): number {
  return Math.floor(diffMs(a, b) / 1000);
}

export function diffMinutes(a: Date, b: Date): number {
  return Math.floor(diffMs(a, b) / 60000);
}

export function isExpired(date: Date, ttlMs: number): boolean {
  return Date.now() - date.getTime() > ttlMs;
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

export function startOfHour(date: Date): Date {
  const d = new Date(date);
  d.setUTCMinutes(0, 0, 0);
  return d;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
}

export function parseDate(input: string | Date | number): Date {
  if (input instanceof Date) return input;
  return new Date(input);
}

/**
 * @deprecated Use startOfDay() with explicit UTC handling instead.
 * This function uses local time which can cause off-by-one errors in bucket grouping.
 */
export function legacyStartOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0); // local time — kept for backward compat
  return d;
}
