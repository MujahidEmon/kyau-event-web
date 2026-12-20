import { AuthProvider } from "@/lib/auth-context";
import { SITE_URL } from "@/lib/env";
import { QueryProvider } from "@/lib/query-client";
import { MotionProvider } from "@/components/ui/motion";
import { ToastProvider } from "@/components/ui/toast";
import { InteractiveGradient } from "@/components/ui/interactive-gradient";
import "./globals.css";

const DESCRIPTION =
  "Admin and organizer console for Khwaja Yunus Ali University events: approvals, registrations, manual payment verification, QR check-in and certificates.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "KYAU Event Management",
    template: "%s | KYAU Event Management",
  },
  description: DESCRIPTION,
  applicationName: "KYAU Events",
  openGraph: {
    type: "website",
    siteName: "KYAU Events",
    title: "KYAU Event Management",
    description: DESCRIPTION,
    url: SITE_URL,
    images: [{ url: "/kyau-event.png", width: 2048, height: 2048, alt: "KYAU Events" }],
  },
  twitter: {
    card: "summary",
    title: "KYAU Event Management",
    description: DESCRIPTION,
    images: ["/kyau-event.png"],
  },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F8943",
  colorScheme: "light",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <InteractiveGradient />
        <MotionProvider>
          <QueryProvider>
            <ToastProvider>
              <AuthProvider>{children}</AuthProvider>
            </ToastProvider>
          </QueryProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
