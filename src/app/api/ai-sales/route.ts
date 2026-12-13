import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";

function fallbackReply(message: string, locale: string): string {
  const q = message.toLowerCase();
  const isVi = locale === "vi" || /[àáạảãăắằẳẵặâấầẩẫậđèéẹẻẽêếềểễệìíịỉĩòóọỏõôốồổỗộơớờởỡợùúụủũưứừửữựỳýỵỷỹ]/i.test(q);

  if (/giá|bao nhiêu|tiền|price|cost|how much|pro/.test(q)) {
    return isVi
      ? "DocForge AI có 3 gói mua 1 lần mở khóa tự động 24/7: 1) Pro Pass: 49.000₫ (4.99 USD) mở khóa toàn bộ 4 công cụ không giới hạn; 2) Bộ Sự nghiệp & Bảng tính: 79.000₫ (7.99 USD); 3) Trọn bộ Playbook Tự động hóa AI: 129.000₫ (12.99 USD). Bạn có thể thanh toán nhanh qua VietQR hoặc Gumroad/PayPal tại trang Checkout!"
      : "DocForge AI offers 3 one-time plans with instant 24/7 license delivery: 1) Pro Pass ($4.99 / 49,000 VND) for unlimited tool usage; 2) Career & Spreadsheet Kit ($7.99); 3) All-in-One AI Automation Playbook ($12.99). Checkout supports VietQR (VN) and Card/PayPal via Gumroad (Global).";
  }

  if (/vietqr|chuyển khoản|ngân hàng|paypal|gumroad|thanh toán|payment/.test(q)) {
    return isVi
      ? "Tại Việt Nam, bạn chỉ cần vào trang Thanh toán -> quét mã VietQR bằng app ngân hàng bất kỳ, hệ thống webhook tự xác nhận trong 3–10 giây và cấp ngay mã License Key Pro. Khách quốc tế thanh toán bằng thẻ Visa/Mastercard hoặc PayPal qua Gumroad cũng nhận key tự động 24/7."
      : "In Vietnam, scan the dynamic VietQR code and our webhook unlocks your Pro License Key in seconds. Globally, pay with Card or PayPal via Gumroad for instant automated fulfillment.";
  }

  if (/cv|ats|resume|excel|csv|quiz|anki|báo giá|invoice/.test(q)) {
    return isVi
      ? "Cả 4 công cụ (Chấm điểm CV ATS, Làm sạch Excel/CSV chuẩn UTF-8 tiếng Việt, Tạo đề ôn thi & Flashcard Anki, Báo giá PDF gắn VietQR) đều dùng thử miễn phí ngay trên trang chủ. Nâng cấp Pro Pass (49.000₫) để bỏ giới hạn số dòng, bỏ watermark và tải trọn bộ mẫu file."
      : "All 4 tools (ATS Resume Scorer, UTF-8 Excel/CSV Cleaner, Notes-to-Anki Quiz Maker, and VietQR Invoice Generator) are free to try right on the homepage. Upgrade to Pro Pass ($4.99) for unlimited exports and zero watermarks.";
  }

  return isVi
    ? "Bạn có thể dùng thử ngay 4 công cụ miễn phí trên trang chủ (CV ATS, Excel/CSV, Quiz Anki, Báo giá VietQR). Nếu cần mở khóa không giới hạn + tải bộ tài nguyên Pro chỉ 49.000₫ (4.99 USD), bấm vào link Mua Pro tự động ngay bên dưới nhé!"
    : "Try all 4 browser tools free on the homepage right now, or click Instant Pro Checkout below to unlock unlimited exports and downloadable templates for $4.99.";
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
Reply concisely (under 90 words) in ${locale === "vi" ? "Vietnamese" : "English"}.
Products & prices:
- Free tier: 4 live browser tools (ATS Resume Scorer, Excel/CSV UTF-8 Cleaner up to 50 rows, Notes-to-Quiz up to 5 questions, VietQR Invoice PDF with small footer).
- Pro Pass: 49,000 VND / $4.99 USD (unlimited rows/questions, full ATS keywords, Anki CSV, watermark-free PDF, instant HMAC license key).
- Career & Spreadsheet Kit: 79,000 VND / $7.99 USD (Pro Pass + ATS Resume & P&L CSV kits).
- AI Automation Playbook: 129,000 VND / $12.99 USD (Everything + 50 automation prompts).
Payments: VietQR automatic bank transfer in Vietnam (Casso/PayOS/SePay), Card & PayPal globally via Gumroad. Never invent fake discounts or false claims.`;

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
