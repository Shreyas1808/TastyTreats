import { StoreProvider } from "@/components/store/StoreContext";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { StoreOverlays } from "@/components/store/StoreOverlays";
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
      <StoreOverlays />
    </StoreProvider>
  );
}
