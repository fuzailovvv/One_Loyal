import type { DependencyList } from "react";
import { useEffect, useState } from "react";

export type Resource<T> = {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
};

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return "Request failed.";
}

export function useResource<T>(
  loader: () => Promise<T>,
  deps: DependencyList,
  initial: T,
): Resource<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    loader()
      .then((value) => {
        if (!cancelled) {
          setData(value);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, revision]);

  return {
    data,
    loading,
    error,
    reload: () => setRevision((value) => value + 1),
  };
}
