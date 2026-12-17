"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { createCustomerBrowserClient } from "@/lib/supabase/client";
import { isProductAvailableInKolkata } from "@/lib/utils/format";
import type {
  BusinessSettings,
  CartItem,
  Order,
  ProductWithCategory,
  Profile,
} from "@/types/database";

interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}

interface StoreContextValue {
  businessSettings: BusinessSettings;
  userId: string | null;
  userEmail: string | null;
  profile: Profile | null;
  authLoading: boolean;
  cartItems: CartItem[];
  cartQuantityMap: Record<string, number>;
  totalItems: number;
  subtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isAccountOpen: boolean;
  setIsAccountOpen: (open: boolean) => void;
  accountTab: "profile" | "orders";
  setAccountTab: (tab: "profile" | "orders") => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  activePaymentOrder: Order | null;
  setActivePaymentOrder: (order: Order | null) => void;
  addToCart: (product: ProductWithCategory) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => Promise<void>;
  reconcileCartWithProducts: (products: ProductWithCategory[]) => void;
  syncCartToDatabase: () => Promise<boolean>;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  showToast: (type: ToastMessage["type"], text: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const LOCAL_CART_KEY = "tasty_treats_cart_v1";

function areNumberArraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface StoreProviderProps {
  children: React.ReactNode;
  initialSettings: BusinessSettings;
  initialUserId: string | null;
  initialUserEmail: string | null;
  initialProfile: Profile | null;
}

export function StoreProvider({
  children,
  initialSettings,
  initialUserId,
  initialUserEmail,
  initialProfile,
}: StoreProviderProps) {
  const [businessSettings] = useState<BusinessSettings>(initialSettings);
  const [userId, setUserId] = useState<string | null>(initialUserId);
  const [userEmail, setUserEmail] = useState<string | null>(initialUserEmail);
  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [authLoading, setAuthLoading] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<"profile" | "orders">("profile");
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [activePaymentOrder, setActivePaymentOrder] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((type: ToastMessage["type"], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadCart = useCallback(async (uid: string | null) => {
    let localCart: CartItem[] = [];
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(LOCAL_CART_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            localCart = parsed.filter(
              (i) => i && typeof i.product_id === "string" && Number(i.quantity) > 0
            );
          }
        }
      } catch {
        localCart = [];
      }
    }

    if (!uid) {
      setCartItems(localCart);
      setCartHydrated(true);
      return;
    }

    const supabase = createCustomerBrowserClient();
    if (!supabase) {
      setCartItems(localCart);
      setCartHydrated(true);
      return;
    }

    // Batch-merge guest localStorage cart into Supabase cart_items on sign-in
    if (localCart.length > 0) {
      const { data: existingRows } = await supabase
        .from("cart_items")
        .select("product_id, quantity")
        .eq("user_id", uid);

      const existingMap = new Map<string, number>(
        (existingRows ?? []).map((r: { product_id: string; quantity: number }) => [
          r.product_id,
          r.quantity,
        ])
      );

      const upsertRows = localCart.map((item) => {
        const currentQty = existingMap.get(item.product_id) ?? 0;
        const mergedQty = Math.min(
          50,
          Math.max(1, currentQty + Math.floor(item.quantity))
        );
        return { user_id: uid, product_id: item.product_id, quantity: mergedQty };
      });

      await supabase
        .from("cart_items")
        .upsert(upsertRows, { onConflict: "user_id,product_id" });

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(LOCAL_CART_KEY);
      }
    }

    const { data, error } = await supabase
      .from("cart_items")
      .select(
        `
        product_id,
        quantity,
        product:products (
          id,
          name,
          price,
          image_url,
          is_available,
          availability_days,
          category:categories ( name )
        )
      `
      )
      .eq("user_id", uid);

    if (!error && data) {
      const mapped: CartItem[] = data
        .map((row: Record<string, unknown>) => {
          const p = (Array.isArray(row.product) ? row.product[0] : row.product) as Record<
            string,
            unknown
          > | null;
          if (!p) return null;
          const cat = (Array.isArray(p.category) ? p.category[0] : p.category) as Record<
            string,
            unknown
          > | null;
          return {
            product_id: String(p.id),
            name: String(p.name),
            category_name: cat ? String(cat.name) : "Bakery",
            price: Number(p.price),
            quantity: Number(row.quantity),
            image_url: (p.image_url as string | null) ?? null,
            is_available: Boolean(p.is_available),
            availability_days: Array.isArray(p.availability_days)
              ? (p.availability_days as number[])
              : [0, 1, 2, 3, 4, 5, 6],
          };
        })
        .filter((item): item is CartItem => item !== null);
      setCartItems(mapped);
    }
    setCartHydrated(true);
  }, []);

  const refreshProfile = useCallback(async () => {
    const supabase = createCustomerBrowserClient();
    if (!supabase) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setUserId(null);
      setUserEmail(null);
      setProfile(null);
      return;
    }

    setUserId(user.id);
    setUserEmail(user.email ?? null);

    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    setProfile((profileData as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    void loadCart(initialUserId);

    const supabase = createCustomerBrowserClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      async (event: string, session: { user?: { id: string; email?: string | null } } | null) => {
        const nextUid = session?.user?.id ?? null;
        setUserId(nextUid);
        setUserEmail(session?.user?.email ?? null);
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          await refreshProfile();
          await loadCart(nextUid);
        } else if (event === "SIGNED_OUT") {
          setProfile(null);
          setCartItems([]);
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [initialUserId, loadCart, refreshProfile]);

  useEffect(() => {
    if (!cartHydrated || userId || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems, cartHydrated, userId]);

  const reconcileCartWithProducts = useCallback(
    (products: ProductWithCategory[]) => {
      if (!products.length) return;
      const byId = new Map(products.map((p) => [p.id, p]));
      setCartItems((prev) => {
        let changed = false;
        const next = prev
          .map((item) => {
            const fresh = byId.get(item.product_id);
            if (!fresh) {
              changed = true;
              return null;
            }
            if (
              fresh.price !== item.price ||
              fresh.is_available !== item.is_available ||
              !areNumberArraysEqual(fresh.availability_days, item.availability_days)
            ) {
              changed = true;
              return {
                ...item,
                name: fresh.name,
                price: fresh.price,
                is_available: fresh.is_available,
                availability_days: fresh.availability_days,
                category_name: fresh.category?.name ?? item.category_name,
              };
            }
            return item;
          })
          .filter((x): x is CartItem => x !== null);
        return changed ? next : prev;
      });
    },
    []
  );

  const syncCartItemToSupabase = useCallback(
    async (productId: string, quantity: number) => {
      if (!userId) return;
      const supabase = createCustomerBrowserClient();
      if (!supabase) return;

      if (quantity <= 0) {
        await supabase
          .from("cart_items")
          .delete()
          .eq("user_id", userId)
          .eq("product_id", productId);
      } else {
        await supabase.from("cart_items").upsert(
          { user_id: userId, product_id: productId, quantity },
          { onConflict: "user_id,product_id" }
        );
      }
    },
    [userId]
  );

  const syncCartToDatabase = useCallback(async (): Promise<boolean> => {
    if (!userId) return false;
    const supabase = createCustomerBrowserClient();
    if (!supabase) return false;
    if (cartItems.length === 0) return true;

    const upsertRows = cartItems.map((item) => ({
      user_id: userId,
      product_id: item.product_id,
      quantity: Math.min(50, Math.max(1, Math.floor(item.quantity))),
    }));

    const { error } = await supabase
      .from("cart_items")
      .upsert(upsertRows, { onConflict: "user_id,product_id" });
    return !error;
  }, [cartItems, userId]);

  const addToCart = useCallback(
    (product: ProductWithCategory) => {
      const availability = isProductAvailableInKolkata(product);
      if (!availability.available) {
        showToast(
          "error",
          availability.reason
            ? `${product.name}: ${availability.reason}`
            : `${product.name} is currently unavailable.`
        );
        return;
      }

      let nextQty = 1;
      setCartItems((prev) => {
        const existing = prev.find((i) => i.product_id === product.id);
        if (existing) {
          nextQty = Math.min(50, existing.quantity + 1);
          return prev.map((i) =>
            i.product_id === product.id
              ? { ...i, quantity: nextQty, price: product.price }
              : i
          );
        }
        return [
          ...prev,
          {
            product_id: product.id,
            name: product.name,
            category_name: product.category?.name ?? "Bakery",
            price: product.price,
            quantity: 1,
            image_url: product.image_url,
            is_available: product.is_available,
            availability_days: product.availability_days,
          },
        ];
      });

      void syncCartItemToSupabase(product.id, nextQty);
      showToast("success", `Added ${product.name} to your cart.`);
    },
    [showToast, syncCartItemToSupabase]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number) => {
      const clamped = Math.floor(quantity);
      if (clamped <= 0) {
        setCartItems((prev) => prev.filter((i) => i.product_id !== productId));
        void syncCartItemToSupabase(productId, 0);
        return;
      }

      const safeQty = Math.min(50, clamped);
      setCartItems((prev) =>
        prev.map((i) => (i.product_id === productId ? { ...i, quantity: safeQty } : i))
      );
      void syncCartItemToSupabase(productId, safeQty);
    },
    [syncCartItemToSupabase]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      setCartItems((prev) => prev.filter((i) => i.product_id !== productId));
      void syncCartItemToSupabase(productId, 0);
    },
    [syncCartItemToSupabase]
  );

  const clearCart = useCallback(async () => {
    setCartItems([]);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(LOCAL_CART_KEY);
    }
    if (userId) {
      const supabase = createCustomerBrowserClient();
      if (supabase) {
        await supabase.from("cart_items").delete().eq("user_id", userId);
      }
    }
  }, [userId]);

  const signInWithGoogle = useCallback(
    async (redirectPath = "/menu") => {
      const supabase = createCustomerBrowserClient();
      if (!supabase) {
        showToast(
          "error",
          "Supabase is not configured yet. Check your environment variables."
        );
        return;
      }

      setAuthLoading(true);
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

      const safeNext =
        redirectPath.startsWith("/") && !redirectPath.startsWith("/admin")
          ? redirectPath
          : "/";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setAuthLoading(false);
        showToast("error", error.message || "Unable to start Google sign-in.");
      }
    },
    [showToast]
  );

  const signOut = useCallback(async () => {
    const supabase = createCustomerBrowserClient();
    if (!supabase) return;
    setAuthLoading(true);
    // Explicitly sign out locally so admin session in `tt-admin-auth` is never invalidated
    await supabase.auth.signOut({ scope: "local" });
    setUserId(null);
    setUserEmail(null);
    setProfile(null);
    setIsAccountOpen(false);
    setAuthLoading(false);
    showToast("info", "You have signed out.");
  }, [showToast]);

  const cartQuantityMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cartItems) {
      map[item.product_id] = item.quantity;
    }
    return map;
  }, [cartItems]);

  const totalItems = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      businessSettings,
      userId,
      userEmail,
      profile,
      authLoading,
      cartItems,
      cartQuantityMap,
      totalItems,
      subtotal,
      isCartOpen,
      setIsCartOpen,
      isAccountOpen,
      setIsAccountOpen,
      accountTab,
      setAccountTab,
      isCheckoutOpen,
      setIsCheckoutOpen,
      activePaymentOrder,
      setActivePaymentOrder,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      reconcileCartWithProducts,
      syncCartToDatabase,
      signInWithGoogle,
      signOut,
      refreshProfile,
      showToast,
    }),
    [
      businessSettings,
      userId,
      userEmail,
      profile,
      authLoading,
      cartItems,
      cartQuantityMap,
      totalItems,
      subtotal,
      isCartOpen,
      isAccountOpen,
      accountTab,
      isCheckoutOpen,
      activePaymentOrder,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      reconcileCartWithProducts,
      syncCartToDatabase,
      signInWithGoogle,
      signOut,
      refreshProfile,
      showToast,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[90] flex max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg transition-all ${
              toast.type === "error"
                ? "border-red-200 bg-red-50 text-red-900"
                : toast.type === "success"
                  ? "border-sage-200 bg-forest-800 text-cream-50"
                  : "border-sage-200 bg-cream-50 text-forest-800"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  toast.type === "success" ? "text-gold-300" : "text-sage-600"
                }`}
              />
            )}
            <span className="flex-1 leading-snug">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
