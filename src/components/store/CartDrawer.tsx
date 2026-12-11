"use client";

import Link from "next/link";
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  AlertTriangle,
  LogIn,
} from "lucide-react";
import { useStore } from "@/components/store/StoreContext";
import { formatINR, isProductAvailableInKolkata } from "@/lib/utils/format";

export function CartDrawer() {
  const {
    cartItems,
    totalItems,
    subtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    userId,
    signInWithGoogle,
    setIsCheckoutOpen,
    showToast,
  } = useStore();

  if (!isCartOpen) return null;

  const unavailableItems = cartItems.filter(
    (item) => !isProductAvailableInKolkata(item).available
  );

  const handleProceedToCheckout = async () => {
    if (cartItems.length === 0) return;
    if (unavailableItems.length > 0) {
      showToast(
        "error",
        `Please remove unavailable items (${unavailableItems
          .map((i) => i.name)
          .join(", ")}) before checkout.`
      );
      return;
    }

    if (!userId) {
      showToast("info", "Please sign in with Google to proceed to checkout.");
      await signInWithGoogle("/menu");
      return;
    }

    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-forest-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div
        className="fixed inset-0"
        onClick={() => setIsCartOpen(false)}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sage-200/70 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-forest-800" />
            <h2 className="font-serif text-2xl font-semibold text-forest-800">
              Your Basket
            </h2>
            <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-xs font-semibold text-forest-700">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="rounded-full p-2 text-neutral-muted transition hover:bg-cream-200 hover:text-forest-800"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cart Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-sage-200 bg-cream-100 text-sage-600">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-serif text-2xl font-semibold text-forest-800">
                Your cart is empty
              </h3>
              <p className="mt-2 max-w-xs text-sm text-neutral-muted">
                Explore Mythri&apos;s freshly baked tiramisu, cupcakes, brownies,
                mini cakes, and specials.
              </p>
              <Link
                href="/menu"
                onClick={() => setIsCartOpen(false)}
                className="bakery-btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                <span>Browse Menu</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {unavailableItems.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">Unavailable items in basket</p>
                    <p className="mt-0.5">
                      {unavailableItems.map((i) => i.name).join(", ")} cannot be
                      ordered today. Remove to continue.
                    </p>
                  </div>
                </div>
              )}

              {cartItems.map((item) => {
                const avail = isProductAvailableInKolkata(item);
                const lineTotal = item.price * item.quantity;

                return (
                  <div
                    key={item.product_id}
                    className="rounded-2xl border border-sage-200/70 bg-cream-100/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-semibold tracking-wider text-sage-600 uppercase">
                          {item.category_name}
                        </span>
                        <h3 className="font-serif text-lg font-semibold text-forest-800">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-neutral-muted">
                          {formatINR(item.price)} each
                        </p>
                        {!avail.available && avail.reason && (
                          <p className="mt-1 text-xs font-medium text-amber-700">
                            {avail.reason}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product_id)}
                        className="rounded-lg p-1.5 text-neutral-muted transition hover:bg-red-50 hover:text-red-700"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-sage-200/60 pt-3">
                      <div className="inline-flex items-center rounded-full border border-sage-200 bg-cream-50">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.product_id, item.quantity - 1)
                          }
                          className="p-2 text-forest-800 transition hover:bg-sage-50 rounded-l-full"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold text-forest-800">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.product_id, item.quantity + 1)
                          }
                          disabled={item.quantity >= 50 || !avail.available}
                          className="p-2 text-forest-800 transition hover:bg-sage-50 disabled:opacity-40 rounded-r-full"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-bold text-forest-800">
                        {formatINR(lineTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout CTA */}
        {cartItems.length > 0 && (
          <div className="border-t border-sage-200/80 bg-cream-100 px-6 py-5">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-neutral-muted">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between border-t border-sage-200/70 pt-2 text-base font-bold text-forest-800">
                <span>Final Total</span>
                <span>{formatINR(subtotal)}</span>
              </div>
            </div>

            {!userId && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-sage-600">
                <LogIn className="h-3.5 w-3.5" />
                <span>Google Sign-In is required before placing your order.</span>
              </p>
            )}

            <button
              type="button"
              onClick={handleProceedToCheckout}
              disabled={unavailableItems.length > 0}
              className="bakery-btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>
                {userId ? "Proceed to Checkout" : "Sign In with Google & Checkout"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
