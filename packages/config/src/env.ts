import type { ZodType } from "zod";

export interface EnvironmentIssue {
  /** Dot-separated variable path, or "(root)" when the issue is not tied to a key. */
  readonly path: string;
  readonly message: string;
}

export class EnvironmentValidationError extends Error {
  readonly issues: readonly EnvironmentIssue[];

  constructor(label: string, issues: readonly EnvironmentIssue[]) {
    const summary = issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ");
    super(`${label} is invalid: ${summary}`);
    this.name = "EnvironmentValidationError";
    this.issues = issues;
  }
}

export type EnvironmentSource = Readonly<Record<string, string | undefined>>;

export interface ParseEnvironmentOptions {
  /** Human-readable label used in error messages, for example "Server environment". */
  readonly label?: string;
}

/**
 * Validate an environment source against a Zod schema and throw an
 * EnvironmentValidationError with every issue when validation fails.
 */
export function parseEnvironment<T>(
  schema: ZodType<T>,
  source: EnvironmentSource,
  options: ParseEnvironmentOptions = {},
): T {
  const result = schema.safeParse(source);
  if (result.success) {
    return result.data;
  }

  const issues: EnvironmentIssue[] = result.error.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)",
    message: issue.message,
  }));

  throw new EnvironmentValidationError(options.label ?? "Environment configuration", issues);
}
