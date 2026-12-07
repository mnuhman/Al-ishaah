import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Category } from "@/types";
import { listActiveCategories } from "@/services/categories.service";
import { errorMessage } from "@/lib/utils";

interface CategoriesContextValue {
  categories: Category[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getCategoryById: (id: string) => Category | undefined;
  categoryLabel: (id: string, language?: "en" | "ml") => string;
}

const CategoriesContext = createContext<CategoriesContextValue | null>(null);

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await listActiveCategories());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<CategoriesContextValue>(
    () => ({
      categories,
      loading,
      error,
      refresh,
      getCategoryById: (id) => categories.find((category) => category.id === id),
      categoryLabel: (id, language = "en") => {
        const category = categories.find((item) => item.id === id);
        if (!category) return "Uncategorised";
        return language === "ml" && category.nameMl ? category.nameMl : category.name;
      },
    }),
    [categories, loading, error, refresh],
  );

  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}

export function useCategories(): CategoriesContextValue {
  const context = useContext(CategoriesContext);
  if (!context) throw new Error("useCategories must be used inside CategoriesProvider");
  return context;
}
