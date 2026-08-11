import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_GITHUB_INGESTION_CONCURRENCY,
  GithubBoundedWorkerPool,
  GithubBoundedWorkerPoolConfigurationError,
  MAX_GITHUB_INGESTION_CONCURRENCY,
} from "@/features/ai-intelligence-center/ingestion/github-bounded-worker-pool";

vi.mock("server-only", () => ({}));

function deferred<Value>() {
  let resolve: (value: Value) => void = () => undefined;
  let reject: (reason?: unknown) => void = () => undefined;
  const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

describe("GithubBoundedWorkerPool", () => {
  it("defaults production execution to concurrency one", async () => {
    const pool = new GithubBoundedWorkerPool();
    const first = deferred<number>();
    const started: number[] = [];
    const worker = vi.fn((value: number) => {
      started.push(value);
      return value === 1 ? first.promise : Promise.resolve(value);
    });

    const execution = pool.map([1, 2], worker);

    expect(pool.concurrency).toBe(DEFAULT_GITHUB_INGESTION_CONCURRENCY);
    expect(started).toEqual([1]);

    first.resolve(1);
    await expect(execution).resolves.toEqual([1, 2]);
  });

  it("allows at most two active workers", async () => {
    const pool = new GithubBoundedWorkerPool(2);
    const gate = deferred<void>();
    let active = 0;
    let maximumActive = 0;
    const worker = vi.fn(async (value: number) => {
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      await gate.promise;
      active -= 1;
      return value;
    });

    const execution = pool.map([1, 2], worker);

    expect(pool.concurrency).toBe(MAX_GITHUB_INGESTION_CONCURRENCY);
    expect(active).toBe(2);

    gate.resolve();
    await expect(execution).resolves.toEqual([1, 2]);
    expect(maximumActive).toBe(2);
  });

  it("keeps output order independent from completion order", async () => {
    const pool = new GithubBoundedWorkerPool(2);
    const first = deferred<string>();
    const second = deferred<string>();
    const execution = pool.map([first, second], ({ promise }) => promise);

    second.resolve("second");
    first.resolve("first");

    await expect(execution).resolves.toEqual(["first", "second"]);
  });

  it.each([0, 3, 1.5, Number.NaN])(
    "rejects concurrency outside the one-to-two boundary",
    (concurrency) => {
      expect(() => new GithubBoundedWorkerPool(concurrency)).toThrowError(
        GithubBoundedWorkerPoolConfigurationError,
      );
    },
  );

  it("rethrows the lowest-index failure and schedules no later batch", async () => {
    const pool = new GithubBoundedWorkerPool(2);
    const firstFailure = new Error("first stable failure");
    const secondFailure = new Error("second stable failure");
    const started: number[] = [];

    const execution = pool.map([0, 1, 2], async (value) => {
      started.push(value);

      if (value === 0) {
        throw firstFailure;
      }

      if (value === 1) {
        throw secondFailure;
      }

      return value;
    });

    await expect(execution).rejects.toBe(firstFailure);
    expect(started).toEqual([0, 1]);
  });
});
