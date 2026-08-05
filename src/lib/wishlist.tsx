import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "convex/react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import type { StoreProduct } from "./store-data";

/** A saved wishlist entry: the product id + the live product document. */
export interface WishlistEntry {
  productId: Id<"products">;
  addedAt: number;
  product: Doc<"products">;
}

interface WishlistContextValue {
  items: WishlistEntry[];
  count: number;
  isLoading: boolean;
  isInWishlist: (productId: string) => boolean;
  /** Add/remove a product. Signed-out users are prompted to sign in first. */
  toggle: (product: StoreProduct) => void;
  /** Remove a product from the wishlist. */
  remove: (productId: string) => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

/**
 * Reactive wishlist backed by Convex. The query only runs for signed-in users
 * (`"skip"` otherwise), so anonymous visitors get an empty wishlist without
 * any server call — the sign-in gate happens when they try to save something.
 */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const data = useQuery(api.wishlist.list, isAuthenticated ? {} : "skip");
  const toggleMutation = useMutation(api.wishlist.toggle);
  const removeMutation = useMutation(api.wishlist.remove);

  const items = data?.items ?? [];
  const productIds = useMemo(
    () => new Set(items.map((i) => i.productId)),
    [items],
  );
  const isLoading = isAuthenticated && data === undefined;

  const promptSignIn = useCallback(() => {
    const returnTo = encodeURIComponent(
      `${location.pathname}${location.search}`,
    );
    toast.info("سجّل دخولك لحفظ المنتجات المفضلة", {
      description: "تُحفظ المفضلة على حسابك وتبقى متزامنة على جميع أجهزتك.",
      action: {
        label: "تسجيل الدخول",
        onClick: () => navigate(`/auth?returnTo=${returnTo}`),
      },
    });
  }, [navigate, location.pathname, location.search]);

  const toggle = useCallback(
    (product: StoreProduct) => {
      if (!isAuthenticated) {
        promptSignIn();
        return;
      }
      const productId = product.id as Id<"products">;
      const wasSaved = productIds.has(productId);
      toggleMutation({ productId })
        .then((res) => {
          toast.success(
            res.added ? "أُضيف إلى المفضلة ❤️" : "أُزيل من المفضلة",
            { description: product.name },
          );
        })
        .catch(() => {
          toast.error(
            wasSaved ? "تعذرت الإزالة من المفضلة" : "تعذرت الإضافة إلى المفضلة",
            { description: "تحقق من اتصالك وحاول مرة أخرى." },
          );
        });
    },
    [isAuthenticated, productIds, toggleMutation, promptSignIn],
  );

  const remove = useCallback(
    (productId: string) => {
      removeMutation({ productId: productId as Id<"products"> }).catch(() => {
        toast.error("تعذرت الإزالة من المفضلة", {
          description: "تحقق من اتصالك وحاول مرة أخرى.",
        });
      });
    },
    [removeMutation],
  );

  const isInWishlist = useCallback(
    (productId: string) => productIds.has(productId as Id<"products">),
    [productIds],
  );

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      isLoading,
      isInWishlist,
      toggle,
      remove,
    }),
    [items, isLoading, isInWishlist, toggle, remove],
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a <WishlistProvider>");
  }
  return ctx;
}
