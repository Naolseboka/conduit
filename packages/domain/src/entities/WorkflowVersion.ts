export interface StepDefinition {
  name: string;
  type: string;
  config: Record<string, unknown>;
  dependencies: string[];
  retryPolicy?: {
    maxAttempts: number;
    initialDelayMs: number;
    maxDelayMs: number;
    backoffMultiplier: number;
  };
  timeoutMs?: number;
}

export interface WorkflowVersionProps {
  id: string;
  workflowId: string;
  version: string;
  stepDefinitions: StepDefinition[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  createdAt: Date;
}

export class WorkflowVersion {
  readonly id: string;
  readonly workflowId: string;
  readonly version: string;
  readonly stepDefinitions: StepDefinition[];
  readonly inputSchema: Record<string, unknown>;
  readonly outputSchema: Record<string, unknown>;
  readonly createdAt: Date;

  constructor(props: WorkflowVersionProps) {
    this.id = props.id;
    this.workflowId = props.workflowId;
    this.version = props.version;
    this.stepDefinitions = props.stepDefinitions;
    this.inputSchema = props.inputSchema;
    this.outputSchema = props.outputSchema;
    this.createdAt = props.createdAt;
  }

  getStep(stepName: string): StepDefinition | undefined {
    return this.stepDefinitions.find(s => s.name === stepName);
  }

  getStepNames(): string[] {
    return this.stepDefinitions.map(s => s.name);
  }

  getDependenciesOf(stepName: string): string[] {
    const step = this.getStep(stepName);
    return step?.dependencies ?? [];
  }

  getRootSteps(): StepDefinition[] {
    return this.stepDefinitions.filter(s => s.dependencies.length === 0);
  }

  /**
   * Computes topological order of steps for execution.
   * Returns step names in dependency-first order.
   */
  getExecutionOrder(): string[] {
    const visited = new Set<string>();
    const order: string[] = [];

    const visit = (stepName: string): void => {
      if (visited.has(stepName)) return;
      visited.add(stepName);
      const step = this.getStep(stepName);
      if (step) {
        for (const dep of step.dependencies) {
          visit(dep);
        }
        order.push(stepName);
      }
    };

    for (const step of this.stepDefinitions) {
      visit(step.name);
    }

    return order;
  }

  /**
   * Semver bump — always increments patch regardless of breaking schema changes.
   * BUG-15: Should inspect inputSchema/outputSchema diff to determine major/minor bump.
   */
  static bumpVersion(currentVersion: string): string {
    const parts = currentVersion.split('.').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) {
      return '1.0.0';
    }
    parts[2] += 1;
    return parts.join('.');
  }

  toJSON(): WorkflowVersionProps {
    return {
      id: this.id,
      workflowId: this.workflowId,
      version: this.version,
      stepDefinitions: this.stepDefinitions,
      inputSchema: this.inputSchema,
      outputSchema: this.outputSchema,
      createdAt: this.createdAt,
    };
  }
}
