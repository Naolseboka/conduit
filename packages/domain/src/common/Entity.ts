import { generateId } from '@conduit/shared';

export abstract class Entity<T extends { id: string }> {
  protected readonly _props: T;

  constructor(props: T) {
    this._props = props;
  }

  get id(): string {
    return this._props.id;
  }

  equals(other: Entity<T>): boolean {
    return this._props.id === other._props.id;
  }

  static generateId(prefix?: string): string {
    return generateId(prefix);
  }
}
