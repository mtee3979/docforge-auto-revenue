import Link from "next/link";
import { listEvolutionLogs } from "@/lib/store";
import { Sparkles, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default function ChangelogPage() {
  const logs = listEvolutionLogs();

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          <Sparkles className="h-3.5 w-3.5" />
          Daily Zero-Idle Evolution • Updated Every Day
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          Nhật ký Nâng cấp Hàng ngày / Daily Product Changelog
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          DocForge AI vận hành quy trình tự kiểm tra bảo mật 78+ bài test và học chuẩn chuyên gia ngành mỗi ngày lúc 22:00 VN để sản phẩm không bao giờ lỗi thời.
        </p>
      </div>

      <div className="space-y-4">
        {logs.map((evo, idx) => (
          <article
            key={evo.cycleId}
            className={`rounded-2xl border bg-white p-6 shadow-sm ${
              idx === 0 ? "border-indigo-300 ring-1 ring-indigo-200" : "border-slate-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-slate-900 px-2.5 py-0.5 font-mono font-bold text-white">
                  {evo.cycleId}
                </span>
                {idx === 0 && (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-bold text-indigo-800">
                    Latest Release
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Security Audit: {evo.auditStatus}
                </span>
              </div>
              <time className="font-mono text-xs text-slate-400">
                {evo.timestamp.replace("T", " ").slice(0, 16)} UTC
              </time>
            </div>

            <h2 className="mt-3 text-base font-bold text-slate-900">
              {evo.improvementShipped.summary}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              <strong className="text-slate-800">Lợi ích cho bạn / Impact:</strong>{" "}
              {evo.improvementShipped.userImpact}
            </p>

            <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">Chuẩn chuyên gia đã nghiên cứu &amp; áp dụng:</p>
              <ul className="mt-1.5 space-y-1">
                {evo.proSourcesStudied.slice(0, 4).map((src, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{src}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              <strong>Nâng cấp dự kiến tiếp theo:</strong> {evo.nextCycleHypothesis}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 p-6 text-white">
        <div>
          <p className="text-base font-bold">Trải nghiệm ngay các nâng cấp mới nhất miễn phí</p>
          <p className="mt-1 text-xs text-slate-300">
            Mọi khách hàng Pro Pass (49k / 4.99 USD) được hưởng miễn phí vĩnh viễn mọi bản nâng cấp tương lai.
          </p>
        </div>
        <Link
          href="/#tools"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-slate-100"
        >
          Mở 4 công cụ ngay
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
