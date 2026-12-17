import type { Metadata } from "next";
import { DeliveryCheckoutFlow } from "@/components/store/DeliveryCheckoutFlow";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Delivery Checkout | Tasty Treats",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DeliveryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <DeliveryCheckoutFlow />
    </div>
  );
}
