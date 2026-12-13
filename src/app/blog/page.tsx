import Link from "next/link";
import { getAllSeoPosts } from "@/lib/seo";
import { BookOpen, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default function BlogIndexPage() {
  const posts = getAllSeoPosts();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
          <BookOpen className="h-3.5 w-3.5" />
          Programmatic SEO Engine (VI + EN)
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          Thư viện Hướng dẫn &amp; Tối ưu Hiệu suất / SEO Knowledge Hub
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Các bài viết hướng dẫn thực tế được tự động cập nhật định kỳ qua Cloud AI (GitHub Actions), tích hợp sẵn Sitemap &amp; RSS để thu hút lưu lượng tìm kiếm tự nhiên từ Google.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {posts.map((post) => (
          <article
            key={post.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-400"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-bold uppercase text-white">
                  {post.lang}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                  {post.toolTarget}
                </span>
                <span className="text-slate-400">{post.publishedAt.slice(0, 10)}</span>
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900">
                <Link href={`/blog/${post.slug}`} className="hover:underline">
                  {post.title}
                </Link>
              </h2>
              <p className="mt-2 text-sm text-slate-600">{post.excerpt}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {post.keywords.slice(0, 4).map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500 border border-slate-200"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100">
              <Link
                href={`/blog/${post.slug}`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
              >
                Đọc hướng dẫn &amp; dùng công cụ miễn phí / Read guide
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
