import { SITE_URL } from "@/lib/env";

const PRIVATE_ROUTES = [
  "/dashboard",
  "/approvals",
  "/events",
  "/my-roles",
  "/registrations",
  "/payments",
  "/payment-submissions",
  "/attendance",
  "/checkin",
  "/venues",
  "/committees",
  "/users",
  "/departments",
  "/categories",
  "/reports",
  "/feedback",
  "/certificates",
  "/notifications",
  "/profile",
  "/reset-password",
];

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/login", "/certifications/verify"],
        disallow: PRIVATE_ROUTES,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
