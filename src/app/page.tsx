import Link from "next/link";
import { ToolsWorkspace } from "./components/ToolsWorkspace";
import { getAllSeoPosts, getProducts } from "@/lib/seo";
import { Check, ArrowRight, Zap, Globe2, ShieldCheck } from "lucide-react";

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
              VN + Global • 4 Free Browser Tools + Automated Pro Fulfillment
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Smart Career, Excel/CSV, Study Quiz &amp; VietQR Toolkit
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Bộ 4 công cụ thực chiến chạy ngay trên trình duyệt — Chấm điểm CV chuẩn ATS, làm sạch dữ liệu Excel/CSV không lỗi font tiếng Việt, tạo đề trắc nghiệm Anki và xuất báo giá gắn VietQR. Dùng miễn phí hoặc mở khóa gói Pro tự động 24/7 qua VietQR &amp; Gumroad/PayPal.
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
                Xem gói Pro &amp; Sản phẩm số (từ 49k / 4.99 USD)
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
                <p className="text-xs text-slate-600">Chạy trực tiếp trên trình duyệt, bảo mật dữ liệu, ra kết quả tức thì.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Globe2 className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-sm font-bold text-slate-900">Dual Market: VN + Global</p>
                <p className="text-xs text-slate-600">Thanh toán VietQR tự động (Casso/PayOS) &amp; Gumroad/PayPal quốc tế.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-slate-700" />
              <div>
                <p className="text-sm font-bold text-slate-900">Instant 3-Second License Key</p>
                <p className="text-xs text-slate-600">Webhook tự xác nhận tiền vào, cấp Key Pro &amp; mở khóa tải file 24/7.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 4-Tool Workspace */}
      <ToolsWorkspace />

      {/* Pricing & Digital Store Preview */}
      <section className="no-print mx-auto max-w-6xl px-4 py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Gói Pro &amp; Tài nguyên Số / Pro Plans &amp; Digital Kits
            </h2>
            <p className="text-sm text-slate-600">
              Mua một lần, mở khóa tự động 24/7 bằng mã License Key chuẩn HMAC-SHA256.
            </p>
          </div>
          <Link href="/store" className="text-sm font-semibold text-indigo-600 hover:underline">
            Xem tất cả &amp; Cổng tải file Pro -&gt;
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {products.map((p, idx) => (
            <div
              key={p.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${
                idx === 0 ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200"
              }`}
            >
              <div>
                <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {p.badgeVi} / {p.badgeEn}
                </span>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{p.nameVi}</h3>
                <p className="text-xs font-medium text-slate-500">{p.nameEn}</p>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {p.priceVnd.toLocaleString("vi-VN")}₫
                  </span>
                  <span className="text-sm font-semibold text-slate-500">
                    / ${p.priceUsd.toFixed(2)} USD
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">{p.shortVi}</p>

                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {p.featuresVi.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                <Link
                  href={`/checkout?product=${p.id}&market=VN`}
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Mua bằng VietQR ({p.priceVnd.toLocaleString("vi-VN")}₫)
                </Link>
                <Link
                  href={`/checkout?product=${p.id}&market=GLOBAL`}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Global Checkout (${p.priceUsd.toFixed(2)} — Card / PayPal)
                </Link>
                <Link
                  href={`/checkout?product=${p.id}&market=SOLANA_DEVNET`}
                  className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  Solana Devnet USDC ({p.priceUsd.toFixed(2)} USDC — 0đ Test)
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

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
