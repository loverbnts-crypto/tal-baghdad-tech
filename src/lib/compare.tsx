import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type { StoreProduct } from "./store-data";

/** Maximum number of devices that can be compared side-by-side. */
export const MAX_COMPARE = 4;

interface CompareContextValue {
  items: StoreProduct[];
  count: number;
  /** True when the product is currently in the compare list. */
  isComparing: (id: string) => boolean;
  /** Add/remove a product (with limit + toast feedback). */
  toggle: (p: StoreProduct) => void;
  /** Remove a single product from the compare list. */
  remove: (p: StoreProduct) => void;
  /** Empty the compare list. */
  clear: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

const STORAGE_KEY = "telbaghdad-compare";

function loadCompare(): StoreProduct[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoreProduct[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

/**
 * Shared compare list, persisted to localStorage so the selection survives
 * navigation (homepage → dedicated /compare page) and page reloads. Mirrors
 * the cart provider pattern (hydration guard for StrictMode).
 */
export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<StoreProduct[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!hydrated) {
      setItems(loadCompare());
      setHydrated(true);
    }
  }, [hydrated]);

  useEffect(() => {
    if (hydrated) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {
        // storage may be unavailable — ignore
      }
    }
  }, [items, hydrated]);

  const toggle = useCallback((p: StoreProduct) => {
    setItems((prev) => {
      if (prev.some((x) => x.id === p.id)) {
        toast.info("أُزيل من المقارنة", { description: p.name });
        return prev.filter((x) => x.id !== p.id);
      }
      if (prev.length >= MAX_COMPARE) {
        toast.error(`حد المقارنة ${MAX_COMPARE} منتجات`, {
          description: "أزل أحد الأجهزة لإضافة جهاز جديد.",
        });
        return prev;
      }
      toast.success("أُضيف إلى المقارنة", { description: p.name });
      return [...prev, p];
    });
  }, []);

  const remove = useCallback((p: StoreProduct) => {
    setItems((prev) => prev.filter((x) => x.id !== p.id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const isComparing = useCallback(
    (id: string) => items.some((x) => x.id === id),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      isComparing,
      toggle,
      remove,
      clear,
    }),
    [items, isComparing, toggle, remove, clear],
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used within a <CompareProvider>");
  }
  return ctx;
}
