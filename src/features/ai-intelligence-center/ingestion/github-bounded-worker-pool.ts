import "server-only";

export const DEFAULT_GITHUB_INGESTION_CONCURRENCY = 1;
export const MAX_GITHUB_INGESTION_CONCURRENCY = 2;

export class GithubBoundedWorkerPoolConfigurationError extends Error {
  readonly code = "GITHUB_BOUNDED_WORKER_POOL_CONFIGURATION_ERROR" as const;

  constructor() {
    super("GitHub bounded worker pool configuration is invalid.");
    this.name = "GithubBoundedWorkerPoolConfigurationError";
  }
}

function validateConcurrency(concurrency: number) {
  if (
    !Number.isSafeInteger(concurrency) ||
    concurrency < 1 ||
    concurrency > MAX_GITHUB_INGESTION_CONCURRENCY
  ) {
    throw new GithubBoundedWorkerPoolConfigurationError();
  }

  return concurrency;
}

/**
 * Executes deterministic batches no larger than the configured boundary.
 * A failed batch is fully settled before its lowest-index failure is rethrown,
 * and no later batch is scheduled.
 */
export class GithubBoundedWorkerPool {
  readonly concurrency: number;

  constructor(
    concurrency: number = DEFAULT_GITHUB_INGESTION_CONCURRENCY,
  ) {
    this.concurrency = validateConcurrency(concurrency);
  }

  async map<Input, Output>(
    inputs: readonly Input[],
    worker: (input: Input, index: number) => Promise<Output>,
  ): Promise<readonly Output[]> {
    const outputs = new Array<Output>(inputs.length);

    for (let offset = 0; offset < inputs.length; offset += this.concurrency) {
      const batch = inputs.slice(offset, offset + this.concurrency);
      const settled = await Promise.allSettled(
        batch.map((input, batchIndex) =>
          worker(input, offset + batchIndex),
        ),
      );

      for (const [batchIndex, result] of settled.entries()) {
        if (result.status === "rejected") {
          throw result.reason;
        }

        outputs[offset + batchIndex] = result.value;
      }
    }

    return Object.freeze(outputs);
  }
}
