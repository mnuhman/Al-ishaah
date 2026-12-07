import { useCallback, useEffect, useRef, useState } from "react";
import type { PageResult } from "@/types";
import { errorMessage } from "@/lib/utils";

interface CursorState<T> {
  page: number;
  cursors: unknown[];
  items: T[];
  hasMore: boolean;
  loading: boolean;
  error: string | null;
}

/**
 * Cursor-based pagination for Firestore. Firestore cannot return an arbitrary
 * page by offset, so we keep the cursor used at the start of each visited page.
 */
export function useCursorPagination<T>(
  fetchPage: (cursor: unknown) => Promise<PageResult<T>>,
  resetKey: string,
) {
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const requestRef = useRef(0);
  const [state, setState] = useState<CursorState<T>>({
    page: 0,
    cursors: [null],
    items: [],
    hasMore: false,
    loading: true,
    error: null,
  });

  const load = useCallback(async (page: number, cursors: unknown[]) => {
    const requestId = ++requestRef.current;
    setState((current) => ({ ...current, loading: true, error: null, page, cursors }));
    try {
      const result = await fetchRef.current(cursors[page] ?? null);
      if (requestId !== requestRef.current) return;
      setState({
        page,
        cursors,
        items: result.items,
        hasMore: result.hasMore,
        loading: false,
        error: null,
      });
    } catch (error) {
      if (requestId !== requestRef.current) return;
      setState((current) => ({ ...current, loading: false, error: errorMessage(error) }));
    }
  }, []);

  useEffect(() => {
    void load(0, [null]);
    return () => {
      requestRef.current += 1;
    };
  }, [resetKey, load]);

  const next = useCallback(() => {
    if (!state.hasMore || state.loading) return;
    void load(state.page + 1, state.cursors);
  }, [load, state]);

  const previous = useCallback(() => {
    if (state.page === 0 || state.loading) return;
    void load(state.page - 1, state.cursors);
  }, [load, state]);

  const refresh = useCallback(() => {
    void load(state.page, state.cursors);
  }, [load, state]);

  return {
    ...state,
    next,
    previous,
    refresh,
    setItems: (items: T[]) => setState((current) => ({ ...current, items })),
  };
}
