import type { MetadataRoute } from "next";

// Бета: закрываем сайт от поисковиков, пока нет своего домена
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
