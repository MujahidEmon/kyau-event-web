import { SITE_URL } from "@/lib/env";

export default function sitemap() {
  return [
    {
      url: `${SITE_URL}/login`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/certifications/verify`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
