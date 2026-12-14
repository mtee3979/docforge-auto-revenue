import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllSeoPosts, getSeoPostBySlug } from "@/lib/seo";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getSeoPostBySlug(slug);
  if (!post) return { title: "Article Not Found — DocForge AI" };
  return {
    title: `${post.title} | DocForge AI`,
    description: post.excerpt,
    keywords: post.keywords,
  };
}

export async function generateStaticParams() {
  return getAllSeoPosts().map((p) => ({ slug: p.slug }));
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getSeoPostBySlug(slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    inLanguage: post.lang,
    keywords: post.keywords.join(", "),
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Link
        href="/blog"
        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Quay lại Thư viện / Back to Guides
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded bg-slate-900 px-2 py-0.5 font-bold uppercase text-white">
          {post.lang}
        </span>
        <span className="text-slate-500">{post.publishedAt.slice(0, 10)}</span>
        <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 border border-emerald-200">
          Tool: {post.toolTarget}
        </span>
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        {post.title}
      </h1>
      <p className="mt-3 text-base text-slate-600">{post.excerpt}</p>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {post.sections.map((sec, idx) => (
          <section key={idx}>
            <h2 className="text-xl font-bold text-slate-900">{sec.heading}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
              {sec.body}
            </p>
          </section>
        ))}
      </div>

      {/* High-Converting Inbound Funnel CTA */}
      <div className="mt-8 rounded-2xl bg-slate-900 p-6 text-white">
        <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase">
          <Sparkles className="h-4 w-4" />
          {post.lang === "vi" ? "Áp dụng ngay miễn phí" : "Try the Free Tool Now"}
        </div>
        <h3 className="mt-2 text-xl font-bold">
          {post.lang === "vi"
            ? "Chạy thử trực tiếp trên DocForge AI hoặc mở khóa gói Pro 24/7"
            : "Run the interactive DocForge AI tool in your browser right now"}
        </h3>
        <p className="mt-1.5 text-sm text-slate-300">
          {post.lang === "vi"
            ? "Tiết kiệm hàng giờ thao tác thủ công — dùng thử miễn phí ngay hoặc chọn gói PRO (49k), KIT (79k) hay ALL (129k) giao tự động 24/7 qua VietQR, PayPal & Solana."
            : "Save hours of manual work — test free in your browser or choose PRO ($4.99), KIT ($7.99), or ALL ($12.99) with instant 24/7 delivery."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href={`/?utm_source=seo_${post.slug}#tools`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-slate-100"
          >
            {post.lang === "vi" ? "Mở công cụ miễn phí" : "Launch Free Tool"}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={`/store?utm_source=seo_${post.slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
          >
            {post.lang === "vi" ? "So sánh 3 gói PRO / KIT / ALL" : "Compare PRO / KIT / ALL"}
          </Link>
        </div>
      </div>
    </article>
  );
}
