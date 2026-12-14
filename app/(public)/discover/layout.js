import { SITE_URL } from "@/lib/env";

export const metadata = {
  title: "Discover events",
  description:
    "Browse published KYAU events — seminars, workshops, conferences, department tours and cultural programs — and register with your university account.",
  alternates: { canonical: `${SITE_URL}/discover` },
};

export default function DiscoverLayout({ children }) {
  return children;
}
