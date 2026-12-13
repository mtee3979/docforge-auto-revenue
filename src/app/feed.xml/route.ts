import { appConfig } from "@/lib/config";
import { getAllSeoPosts } from "@/lib/seo";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const posts = getAllSeoPosts().slice(0, 30);
  const base = appConfig.siteUrl;

  const itemsXml = posts
    .map(
      (p) => `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${base}/blog/${escapeXml(p.slug)}</link>
      <guid>${base}/blog/${escapeXml(p.slug)}</guid>
      <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
      <description>${escapeXml(p.excerpt)}</description>
    </item>`
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(appConfig.brandName)} — Guides &amp; Productivity Tools</title>
    <link>${base}</link>
    <description>Automated bilingual guides on ATS resumes, Excel/CSV cleanup, active recall study quizzes, and freelance invoicing.</description>
    ${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "s-maxage=3600, stale-while-revalidate",
    },
  });
}
