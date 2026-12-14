import Link from "next/link";
import { ToolsWorkspace } from "./components/ToolsWorkspace";
import { HomePricingPreview } from "./components/HomePricingPreview";
import { getAllSeoPosts, getProducts } from "@/lib/seo";
import { ArrowRight, Zap, Globe2, ShieldCheck } from "lucide-react";

export default function HomePage() {
  const products = getProducts();
  const latestPosts = getAllSeoPosts().slice(0, 4);

  return (
    <div>
      {/* Hero Banner */}
      <section className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
              <Zap className="h-3.5 w-3.5" />
              VN + Global • 4 Free Browser Tools + 3 Differentiated Pro Tiers
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Smart Career, Excel/CSV, Study Quiz &amp; VietQR Toolkit
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Bộ 4 công cụ thực chiến chạy ngay trên trình duyệt — Chấm điểm CV chuẩn ATS, làm sạch dữ liệu Excel/CSV không lỗi font tiếng Việt, tạo đề trắc nghiệm Anki và xuất báo giá gắn VietQR. Dùng miễn phí hoặc chọn gói PRO / KIT / ALL tự động 24/7 qua VietQR, PayPal &amp; Solana Devnet.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#tools"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Dùng thử 4 công cụ ngay / Try Free Tools
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/store"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                So sánh gói PRO / KIT / ALL (từ 49k / $4.99)
              </Link>
              <Link
                href="/solana"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                DocForge Pay-Sol (Solana Devnet USDC + AI/MCP)
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <Zap className="mt-0.5 h-5 w-5 text-indigo-600" />
              <div>
                <p className="text-sm font-bold text-slate-900">100% Real Working Tools</p>
                <p className="text-xs text-slate-600">Chạy trực tiếp trên trình duyệt, bảo mật dữ liệu, nâng cấp tính năng thật theo từng gói.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Globe2 className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-sm font-bold text-slate-900">Dual Market: VN + Global</p>
                <p className="text-xs text-slate-600">Thanh toán VietQR (có QR NAPAS247 dự phòng offline) &amp; PayPal/Gumroad quốc tế.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-slate-700" />
              <div>
                <p className="text-sm font-bold text-slate-900">Instant HMAC-SHA256 Fulfillment</p>
                <p className="text-xs text-slate-600">Cấp Key chuẩn PRO/KIT/ALL tự động, mở khóa công cụ nâng cao &amp; 2–9 file tài nguyên.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 4-Tool Workspace */}
      <ToolsWorkspace />

      {/* Pricing & Digital Store Preview (Locale-aware Client Section) */}
      <HomePricingPreview products={products} />

      {/* Auto-SEO Articles Preview */}
      <section className="no-print mx-auto max-w-6xl px-4 py-8">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Hướng dẫn &amp; Bài viết SEO Tự động / Automated SEO Guides
            </h2>
            <p className="text-xs text-slate-500">
              Được hệ thống Cloud AI (GitHub Actions) tự nghiên cứu từ khóa và xuất bản định kỳ để kéo khách tự nhiên từ Google.
            </p>
          </div>
          <Link href="/blog" className="text-sm font-semibold text-indigo-600 hover:underline">
            Xem tất cả ({latestPosts.length}+) -&gt;
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {latestPosts.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-400 hover:shadow-sm"
            >
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-bold uppercase text-slate-700">
                  {post.lang}
                </span>
                <span className="text-slate-400">{post.publishedAt.slice(0, 10)}</span>
              </div>
              <h3 className="mt-2 font-bold text-slate-900">{post.title}</h3>
              <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{post.excerpt}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
