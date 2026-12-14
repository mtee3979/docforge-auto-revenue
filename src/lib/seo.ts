import fs from "fs";
import path from "path";

export interface SeoSection {
  heading: string;
  body: string;
}

export interface SeoPost {
  slug: string;
  lang: "vi" | "en";
  title: string;
  excerpt: string;
  publishedAt: string;
  toolTarget: "cv-ats" | "csv-cleaner" | "quiz-maker" | "invoice-qr";
  keywords: string[];
  source: string;
  sections: SeoSection[];
}

export interface ProductItem {
  id: string;
  slug: string;
  tier?: "PRO" | "KIT" | "ALL";
  badgeVi: string;
  badgeEn: string;
  nameVi: string;
  nameEn: string;
  shortVi: string;
  shortEn: string;
  priceVnd: number;
  priceUsd: number;
  gumroadEnvKey: string;
  featuresVi: string[];
  featuresEn: string[];
  deliverables: string[];
}

export function getAllSeoPosts(lang?: "vi" | "en"): SeoPost[] {
  const filePath = path.join(process.cwd(), "data", "seo-posts.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as SeoPost[];
    const sorted = [...raw].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return lang ? sorted.filter((p) => p.lang === lang) : sorted;
  } catch {
    return [];
  }
}

export function getSeoPostBySlug(slug: string): SeoPost | null {
  const all = getAllSeoPosts();
  return all.find((p) => p.slug === slug) || null;
}

export function getProducts(): ProductItem[] {
  const filePath = path.join(process.cwd(), "data", "products.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as ProductItem[];
  } catch {
    return [];
  }
}

export function getProductById(id: string): ProductItem | null {
  return getProducts().find((p) => p.id === id) || null;
}
