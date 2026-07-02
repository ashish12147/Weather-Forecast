import type { Metadata } from "next";
import { StoreProvider } from "@/components/store-provider";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ShipProof — Launch-readiness audits for AI-built apps",
    template: "%s · ShipProof",
  },
  description:
    "ShipProof audits AI-built apps for broken flows, security risks, mobile issues, fake success states, missing error handling, and production-readiness gaps.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <ToastProvider>
          <StoreProvider>{children}</StoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
