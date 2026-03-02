import { useState, useEffect, useRef } from "react";

interface FetchState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

// Branch B: changed dep array to include nothing (manual deps via ref) + added AbortController
export function useFetch<T>(url: string): FetchState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const urlRef = useRef(url);

  useEffect(() => {
    urlRef.current = url;
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch(urlRef.current, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []); // Branch B: intentionally empty deps with urlRef pattern

  return { data, error, loading };
}
