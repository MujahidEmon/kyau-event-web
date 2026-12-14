import { SITE_URL } from "@/lib/env";

export default function sitemap() {
  return [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/discover`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/login`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/certifications/verify`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
