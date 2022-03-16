export interface FieldValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: FieldValidationError[];
}

export function validateCronExpression(expression: string): ValidationResult {
  const errors: FieldValidationError[] = [];
  const parts = expression.trim().split(/\s+/);

  if (parts.length < 5 || parts.length > 6) {
    return {
      valid: false,
      errors: [{ field: 'cronExpression', message: 'Cron expression must have 5 or 6 fields', code: 'INVALID_CRON_FORMAT' }],
    };
  }

  const ranges = [
    { min: 0, max: 59, name: 'minute' },
    { min: 0, max: 23, name: 'hour' },
    { min: 1, max: 31, name: 'day-of-month' },
    { min: 1, max: 12, name: 'month' },
    { min: 0, max: 7, name: 'day-of-week' },
  ];

  const fieldsToCheck = parts.length === 6 ? parts.slice(1) : parts;

  for (let i = 0; i < 5; i++) {
    const field = fieldsToCheck[i];
    const range = ranges[i];
    if (!isValidCronField(field, range.min, range.max)) {
      errors.push({
        field: 'cronExpression',
        message: `Invalid ${range.name} field: '${field}'`,
        code: 'INVALID_CRON_FIELD',
      });
    }
  }

  return { valid: errors.length === 0, errors };
}

function isValidCronField(field: string, min: number, max: number): boolean {
  if (field === '*') return true;
  if (/^\*\/\d+$/.test(field)) {
    const step = parseInt(field.split('/')[1], 10);
    return step >= 1 && step <= max;
  }
  if (/^\d+$/.test(field)) {
    const val = parseInt(field, 10);
    return val >= min && val <= max;
  }
  if (/^\d+-\d+$/.test(field)) {
    const [lo, hi] = field.split('-').map(Number);
    return lo >= min && hi <= max && lo <= hi;
  }
  if (field.includes(',')) {
    return field.split(',').every(f => isValidCronField(f.trim(), min, max));
  }
  return false;
}

export function validateTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function validateSemver(version: string): boolean {
  return /^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?(\+[a-zA-Z0-9.]+)?$/.test(version);
}

export function validateJsonSchema(schema: unknown): ValidationResult {
  const errors: FieldValidationError[] = [];
  if (typeof schema !== 'object' || schema === null) {
    errors.push({ field: 'schema', message: 'Schema must be an object', code: 'INVALID_SCHEMA' });
    return { valid: false, errors };
  }
  return { valid: true, errors: [] };
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}
