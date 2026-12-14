import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";

function fallbackReply(message: string, locale: string): string {
  const q = message.toLowerCase();
  const isVi = locale === "vi" || /[àáạảãăắằẳẵặâấầẩẫậđèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹ]/i.test(q);

  if (/khác|so sánh|gói nào|nên mua|compare|difference|tier|kit|all|playbook/.test(q)) {
    return isVi
      ? "3 gói mua 1 lần khác biệt rõ cả công cụ lẫn tài nguyên: 1) PRO (49k / $4.99): bỏ giới hạn dòng/câu hỏi, Anki Cloze, PDF sạch không watermark + 2 cẩm nang. 2) KIT (79k / $7.99): thêm kiểm toán 6 mục CV & Google XYZ, phân tích cột CSV + lọc trùng theo Email/SĐT, Flashcard lật thẻ, Hóa đơn VND/USD/EUR + 5 file mẫu CV & Excel công thức sống. 3) ALL (129k / $12.99): thêm so khớp 5 JD cùng lúc, lọc dòng lỗi CSV & JSON n8n, Thi thử bấm giờ, Hóa đơn HTML độc lập + đủ 9 file (Kiến trúc Cloud 0đ, YAML/SQL/MCP, 50 Prompt)."
      : "Each one-time tier adds real tool capabilities + files: 1) PRO ($4.99 / 49k): unlimited rows/questions, Anki Cloze, watermark-free PDF + 2 playbooks. 2) KIT ($7.99 / 79k): adds 6-section ATS audit & XYZ rewrites, CSV column profiler & key-column dedup, Flashcard flip/retry, multi-currency invoices + 5 files (bilingual resumes & live-formula Excel CSVs). 3) ALL ($12.99 / 129k): adds 5-JD batch match, CSV anomaly split & n8n JSON, Timed Mock Exam, standalone HTML invoices + all 9 files (Cloud Architecture, YAML/SQL/MCP, 50 Prompts).";
  }

  if (/giá|bao nhiêu|tiền|price|cost|how much|pro/.test(q)) {
    return isVi
      ? "DocForge AI có 3 gói mua 1 lần mở khóa tự động 24/7: 1) PRO Pass: 49.000₫ ($4.99) mở giới hạn 4 công cụ + 2 tài liệu; 2) KIT Sự nghiệp & Bảng tính: 79.000₫ ($7.99) nâng cấp sâu 4 công cụ + 5 tài liệu CV & Excel; 3) ALL Playbook Tự động hóa AI: 129.000₫ ($12.99) mở khóa 100% tính năng cao cấp + MCP + đủ 9 tài liệu. Xem bảng so sánh 4 cột tại /store!"
      : "DocForge AI offers 3 distinct one-time tiers: 1) PRO Pass ($4.99 / 49k VND) — unlimited core tools + 2 files; 2) KIT Career & Sheets ($7.99 / 79k VND) — pro analytics, multi-currency invoices & 5 files; 3) ALL Automation Playbook ($12.99 / 129k VND) — flagship batch/exam/HTML modes, MCP extras & all 9 files. Compare all 4 tiers on /store!";
  }

  if (/vietqr|chuyển khoản|ngân hàng|paypal|gumroad|thanh toán|payment/.test(q)) {
    return isVi
      ? "Tại Việt Nam, bạn chỉ cần vào trang Thanh toán -> quét mã VietQR bằng app ngân hàng bất kỳ (có sẵn QR dự phòng chuẩn NAPAS247 tải PNG) và giữ nguyên nội dung chuyển khoản để cấp License Key tự động. Khách quốc tế có thể thanh toán qua PayPal / Card kèm Mã đơn trong ghi chú, hoặc thử Solana Devnet USDC."
      : "In Vietnam, scan the dynamic VietQR code (with built-in offline NAPAS247 PNG fallback) keeping the exact transfer memo to receive your License Key. Globally, pay via PayPal / Card with your Order Code in the note, or test live on Solana Devnet USDC.";
  }

  if (/cv|ats|resume|excel|csv|quiz|anki|báo giá|invoice/.test(q)) {
    return isVi
      ? "Cả 4 công cụ (Chấm điểm CV ATS, Làm sạch Excel/CSV chuẩn UTF-8, Tạo đề ôn thi & Flashcard Anki, Báo giá PDF gắn VietQR) đều dùng thử miễn phí trên trang chủ. Gói PRO (49k) bỏ giới hạn cơ bản, KIT (79k) thêm kiểm toán CV/CSV & đa tiền tệ + 5 file, còn ALL (129k) mở khóa trọn bộ tính năng cao cấp & 9 tài liệu."
      : "All 4 tools (ATS Resume Scorer, UTF-8 Excel/CSV Cleaner, Notes-to-Anki Quiz Maker, and VietQR Invoice Generator) are free to try on the homepage. PRO ($4.99) removes core caps, KIT ($7.99) adds deep audits & 5 career/Excel files, and ALL ($12.99) unlocks batch/exam/HTML modes + all 9 files.";
  }

  return isVi
    ? "Bạn có thể dùng thử ngay 4 công cụ miễn phí trên trang chủ. Muốn xem sự khác biệt rõ rệt giữa Miễn phí, PRO (49k), KIT (79k) và ALL (129k)? Hãy mở trang Cửa hàng (/store) hoặc hỏi tôi gói nào hợp nhu cầu của bạn nhé!"
    : "Try all 4 browser tools free on the homepage, or compare Free vs PRO ($4.99) vs KIT ($7.99) vs ALL ($12.99) on /store — ask me which tier fits your workflow!";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body.message || "").trim().slice(0, 600);
    const locale = body.locale === "en" ? "en" : "vi";

    if (!message) {
      return NextResponse.json({ reply: fallbackReply("", locale), engine: "fallback" });
    }

    if (!appConfig.geminiApiKey) {
      return NextResponse.json({
        reply: fallbackReply(message, locale),
        engine: "rule-based-zero-cost",
      });
    }

    const systemPrompt = `You are DocForge AI's helpful, honest 24/7 sales & product assistant.
Reply concisely (under 100 words) in ${locale === "vi" ? "Vietnamese" : "English"}.
Exact 4-tier ladder (never exaggerate or invent features):
- Free ($0): 4 live browser tools (ATS score + top 5 missing keywords, CSV up to 50 rows + OWASP + UTF-8 BOM, Quiz up to 5 questions, VietQR/Solana Invoice PDF with small watermark).
- PRO Pass (49,000 VND / $4.99 USD): Unlimited rows (10,000) & questions, full ATS keywords + .txt report, Anki Basic/Cloze CSV + Tags, watermark-free PDF, plus 2 downloads (35-Point ATS Checklist + Freelance 50/50 Payment Playbook).
- KIT Career & Spreadsheet (79,000 VND / $7.99 USD): Everything in PRO + 6-section ATS audit, weak-phrase detector & dynamic Google XYZ bullets + .md plan; CSV column quality profiler, key-column dedup (Email/Phone) & JSON/Audit export; Flashcard flip + Retry-Missed drill + Reversed Anki; Multi-currency invoices (VND/USD/EUR), due dates/terms, 5 saved presets & CSV; plus 5 total downloads (+3 Bilingual EN/VI ATS Resumes & 60 XYZ verbs, Live-Formula P&L CSV, Freelance KPI & Cashflow CSV).
- ALL Automation Playbook (129,000 VND / $12.99 USD): Everything in PRO + KIT + 5-JD Batch Comparison, Recruiter Pitch & JSON; CSV row filter/modified-row split & automation JSON records; Timed Mock Exam, Exam+Answer Key .md & LMS JSON; Standalone branded HTML invoice, 50/50 milestone split & Accounting JSON; full MCP tier unlocks; plus all 9 downloads (+Zero-Cost Cloud Architecture Blueprint, GitHub Actions/SQL/MCP Starter Pack, 50 Production Prompts, Conversion Funnel & Unit Economics CSV).
Payments: VietQR bank transfer in Vietnam (with offline NAPAS247 fallback), PayPal / Card globally, and Solana Devnet USDC test rail.`;

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      appConfig.geminiModel
    )}:generateContent?key=${encodeURIComponent(appConfig.geminiApiKey)}`;

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${systemPrompt}\n\nCustomer question: ${message}` }],
          },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        reply: fallbackReply(message, locale),
        engine: "fallback-on-api-limit",
      });
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      fallbackReply(message, locale);

    return NextResponse.json({ reply: text, engine: appConfig.geminiModel });
  } catch {
    return NextResponse.json({
      reply: fallbackReply("", "vi"),
      engine: "fallback",
    });
  }
}
