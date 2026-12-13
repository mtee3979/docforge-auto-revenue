import type { MetadataRoute } from "next";
import { appConfig } from "@/lib/config";
import { getAllSeoPosts } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appConfig.siteUrl;
  const posts = getAllSeoPosts();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${base}/solana`, lastModified: new Date(), changeFrequency: "daily", priority: 0.95 },
    { url: `${base}/store`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/blog`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/changelog`, lastModified: new Date(), changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/checkout`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
  ];

  const postRoutes: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.publishedAt),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...postRoutes];
}
