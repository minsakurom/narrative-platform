import { runtimeError } from "./errors.js";

export interface ServiceToken<T> {
  readonly key: string;
  readonly __type?: T;
}

export function createServiceToken<T>(key: string): ServiceToken<T> {
  return Object.freeze({ key });
}

/**
 * Small typed service locator used by the runtime kernel to coordinate
 * collaborators (event recorder, publisher, control modes, interaction
 * handlers) without importing their concrete packages.
 */
export class RuntimeServices {
  private readonly instances = new Map<string, unknown>();

  register<T>(token: ServiceToken<T>, instance: T): void {
    if (this.instances.has(token.key)) {
      throw runtimeError("EXECUTION_STATE_INVALID", `Service ${token.key} is already registered`, {
        service: token.key,
      });
    }
    this.instances.set(token.key, instance);
  }

  replace<T>(token: ServiceToken<T>, instance: T): void {
    this.instances.set(token.key, instance);
  }

  has(token: ServiceToken<unknown>): boolean {
    return this.instances.has(token.key);
  }

  get<T>(token: ServiceToken<T>): T {
    if (!this.instances.has(token.key)) {
      throw runtimeError("SERVICE_NOT_REGISTERED", `Service ${token.key} is not registered`, {
        service: token.key,
      });
    }
    return this.instances.get(token.key) as T;
  }

  keys(): readonly string[] {
    return [...this.instances.keys()].sort();
  }
}
