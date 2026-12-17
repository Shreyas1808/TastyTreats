"use client";

import dynamic from "next/dynamic";
import { useStore } from "@/components/store/StoreContext";

const CartDrawer = dynamic(
  () => import("@/components/store/CartDrawer").then((mod) => mod.CartDrawer),
  { ssr: false }
);

const AccountDrawer = dynamic(
  () =>
    import("@/components/store/AccountDrawer").then((mod) => mod.AccountDrawer),
  { ssr: false }
);

const CheckoutModal = dynamic(
  () =>
    import("@/components/store/CheckoutModal").then((mod) => mod.CheckoutModal),
  { ssr: false }
);

const UpiPaymentModal = dynamic(
  () =>
    import("@/components/store/UpiPaymentModal").then(
      (mod) => mod.UpiPaymentModal
    ),
  { ssr: false }
);

/**
 * Lazily loads interactive drawers and checkout modals only when triggered,
 * keeping initial JS bundles small on Home, Menu, and Contact pages.
 */
export function StoreOverlays() {
  const { isCartOpen, isAccountOpen, isCheckoutOpen, activePaymentOrder } =
    useStore();

  return (
    <>
      {isCartOpen && <CartDrawer />}
      {isAccountOpen && <AccountDrawer />}
      {isCheckoutOpen && <CheckoutModal />}
      {activePaymentOrder && <UpiPaymentModal />}
    </>
  );
}
