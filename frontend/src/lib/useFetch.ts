"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";

/** Load data from the API with loading/error state. Pass null to skip. */
export function useFetch<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError(null);
    try { setData(await api<T>(path)); setStatus(200); }
    catch (e) { setError((e as Error).message); setStatus(e instanceof ApiError ? e.status : 0); }
    setLoading(false);
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, error, status, loading, reload: load, setData };
}
