export function startOfDayUTC(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function endOfDayUTC(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

export function startOfDayLocal(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function subtractDays(date: Date, days: number): Date {
  return addDays(date, -days);
}

export function differenceInMs(a: Date, b: Date): number {
  return a.getTime() - b.getTime();
}

export function differenceInSeconds(a: Date, b: Date): number {
  return Math.floor(differenceInMs(a, b) / 1000);
}

export function differenceInMinutes(a: Date, b: Date): number {
  return Math.floor(differenceInMs(a, b) / 60000);
}

export function differenceInHours(a: Date, b: Date): number {
  return Math.floor(differenceInMs(a, b) / 3600000);
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
}

export function isSameUTCDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

export function parseISO(str: string): Date {
  const d = new Date(str);
  if (isNaN(d.getTime())) {
    throw new Error(`Invalid date string: ${str}`);
  }
  return d;
}

export function toUTCISOString(date: Date): string {
  return date.toISOString();
}

export function nowUTC(): Date {
  return new Date();
}

export function windowStartUTC(days: number, from: Date = new Date()): Date {
  return subtractDays(startOfDayUTC(from), days - 1);
}
