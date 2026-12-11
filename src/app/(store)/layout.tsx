import { StoreProvider } from "@/components/store/StoreContext";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { CartDrawer } from "@/components/store/CartDrawer";
import { AccountDrawer } from "@/components/store/AccountDrawer";
import { CheckoutModal } from "@/components/store/CheckoutModal";
import { UpiPaymentModal } from "@/components/store/UpiPaymentModal";
import {
  getBusinessSettings,
  getCurrentSessionContext,
} from "@/lib/queries/storefront";

export const dynamic = "force-dynamic";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ settings }, session] = await Promise.all([
    getBusinessSettings(),
    getCurrentSessionContext(),
  ]);

  return (
    <StoreProvider
      initialSettings={settings}
      initialUserId={session.userId}
      initialUserEmail={session.email}
      initialProfile={session.profile}
    >
      <div className="flex min-h-screen flex-col">
        <StoreHeader />
        <main className="flex-1">{children}</main>
        <StoreFooter />
      </div>
      <CartDrawer />
      <AccountDrawer />
      <CheckoutModal />
      <UpiPaymentModal />
    </StoreProvider>
  );
}
