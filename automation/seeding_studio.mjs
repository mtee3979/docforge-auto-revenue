// Cỗ máy 2 — Commercial Seeding Studio (Daily Multi-Platform Ethical Seeding Packs)
// Generates fresh, natural storytelling posts (FB Groups VN, LinkedIn/Threads EN, 30s TikTok/Reels script)
// powered by Gemini 3.5 Flash Lite with UTM tracking links — ZERO clone spam!

import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const SEEDING_FILE = path.join(process.cwd(), "data", "seeding-packs.json");

const ANGLES = [
  {
    toolFocus: "cv-ats",
    theme: "Vì sao CV đẹp mắt của sinh viên/nhân sự vẫn bị hệ thống ATS loại ngay vòng gửi xe & cách tự chấm điểm miễn phí",
  },
  {
    toolFocus: "csv-cleaner",
    theme: "Cứu nguy file CSV khách hàng lỗi font tiếng Việt, sai tên miền email (gmial.com) và mất số 0 đầu SĐT trong 10 giây",
  },
  {
    toolFocus: "quiz-maker",
    theme: "Bí kíp ôn thi cuối kỳ: dán ghi chú bài giảng -> tự tạo đề trắc nghiệm & thẻ Anki Cloze 2.1.54+ trong 30 giây",
  },
  {
    toolFocus: "invoice-qr",
    theme: "Freelancer gửi báo giá PDF gắn sẵn mã VietQR động giúp khách quét thanh toán nhanh gấp 3 lần",
  },
];

async function generateWithGemini(angle, siteUrl) {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (!apiKey) return null;

  const fbLink = `${siteUrl}/?utm_source=seeding_fb_${angle.toolFocus}#tools`;
  const enLink = `${siteUrl}/?utm_source=seeding_en_${angle.toolFocus}#tools`;

  const prompt = `You are a practical SaaS Growth Marketer writing ethical, high-value, non-spammy community seeding content for DocForge AI (${siteUrl}).
Angle: "${angle.theme}" (Tool: ${angle.toolFocus}).
Rules:
- NEVER fake revenue, fake user counts, or clickbait lies.
- Lead with genuine actionable value first so community admins welcome the post.
- Include the exact UTM link naturally at the end.

Return ONLY valid raw JSON (no markdown fences):
{
  "fbGroupVi": "Natural Vietnamese storytelling post for Facebook career/student/office groups (120-180 words), includes 3 real tips + natural link ${fbLink}",
  "linkedinThreadsEn": "Crisp English 4-line value hook post for LinkedIn/Threads/X (70-110 words) + natural link ${enLink}",
  "tiktok30sScriptVi": "30-second Vietnamese screen-recording script with timestamps [0-3s Hook], [3-23s Demo], [23-30s CTA] pointing to DocForge AI"
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    if (!parsed.fbGroupVi || !parsed.linkedinThreadsEn || !parsed.tiktok30sScriptVi) return null;
    return { ...parsed, engine: `gemini:${model}` };
  } catch {
    return null;
  }
}

function buildFallbackPack(angle, siteUrl) {
  const fbLink = `${siteUrl}/?utm_source=seeding_fb_${angle.toolFocus}#tools`;
  const enLink = `${siteUrl}/?utm_source=seeding_en_${angle.toolFocus}#tools`;
  return {
    engine: "template-fallback",
    fbGroupVi: `Mẹo nhỏ cho anh em hay dính lỗi "${angle.theme}":\n1) Chuẩn hóa định dạng ngay từ đầu (Unicode UTF-8 / bố cục rõ ràng) thay vì sửa tay từng dòng.\n2) Kiểm tra lại các lỗi hay bị bỏ sót (từ khóa thiếu, dòng trùng lặp, sai tên miền email gmial.com, mất số 0 đầu SĐT).\n3) Dùng thử bộ công cụ chạy thẳng trên trình duyệt (không cần cài phần mềm, không cần đăng ký) mình đang phát triển tại đây: ${fbLink}\nAnh em dùng thử thấy chỗ nào cần nâng cấp cứ bấm nút Góp ý dưới công cụ, hệ thống tự cập nhật cải tiến mỗi ngày nhé!`,
    linkedinThreadsEn: `Most people still lose 30–60 minutes every week fixing formatting manually (${angle.toolFocus}).\n\nI built a zero-signup browser toolkit that handles ATS resume keyword gaps, OWASP-safe UTF-8 CSV cleanup (including gmial.com typo auto-fixes), Anki 2.1.54+ Cloze flashcards, and VietQR invoices — updated daily.\n\nTry it free right in your browser: ${enLink}`,
    tiktok30sScriptVi: `[0-3s Hook] Đừng ngồi sửa tay 30 phút nữa — thử cách tự động này trong 10 giây!\n[3-23s Demo] Quay màn hình dán dữ liệu thật vào tab ${angle.toolFocus} trên DocForge AI -> chỉ rõ số lỗi được tự động sửa ngay lập tức -> bấm tải file sạch.\n[23-30s CTA] Dùng thử miễn phí trực tiếp trên trình duyệt tại docforge-auto-revenue.vercel.app (cập nhật tính năng mới mỗi ngày!).`,
  };
}

export async function generateSeedingPack() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://docforge-auto-revenue.vercel.app").replace(/\/$/, "");
  const existing = fs.existsSync(SEEDING_FILE)
    ? JSON.parse(fs.readFileSync(SEEDING_FILE, "utf8"))
    : [];

  const angle = ANGLES[existing.length % ANGLES.length];
  const generated = (await generateWithGemini(angle, siteUrl)) || buildFallbackPack(angle, siteUrl);

  const pack = {
    packId: `SEED-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(existing.length + 1).padStart(2, "0")}`,
    createdAt: new Date().toISOString(),
    toolFocus: angle.toolFocus,
    theme: angle.theme,
    engine: generated.engine,
    fbGroupVi: generated.fbGroupVi,
    linkedinThreadsEn: generated.linkedinThreadsEn,
    tiktok30sScriptVi: generated.tiktok30sScriptVi,
    ctaUrl: `${siteUrl}/?utm_source=seeding_${angle.toolFocus}#tools`,
  };

  existing.unshift(pack);
  fs.writeFileSync(SEEDING_FILE, JSON.stringify(existing.slice(0, 30), null, 2), "utf8");
  return pack;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pack = await generateSeedingPack();
  console.log("Generated Seeding Pack:", JSON.stringify(pack, null, 2));
}
