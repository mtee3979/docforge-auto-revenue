// Cỗ máy 2 — Step 2: Autonomous Bilingual SEO Article Generator
// Uses Google Gemini API when GEMINI_API_KEY is present; clean editorial fallback otherwise.

import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { discoverTopics } from "./market_radar.mjs";

const SEO_FILE = path.join(process.cwd(), "data", "seo-posts.json");

function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function generateWithGemini(candidate, liveSignals) {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (!apiKey) return null;

  const prompt = `Write an original, practical, zero-fluff SEO guide in ${
    candidate.lang === "vi" ? "Vietnamese" : "English"
  }.
Topic: "${candidate.topic}"
Target free browser tool on DocForge AI: "${candidate.toolTarget}"
Target keywords: ${candidate.keywords.join(", ")}
Recent industry context signals (optional inspiration): ${liveSignals.slice(0, 3).join(" | ")}

Return ONLY valid raw JSON (no markdown code fences) matching this exact structure:
{
  "title": "compelling SEO title under 75 chars",
  "excerpt": "clear 1-2 sentence meta description under 160 chars",
  "sections": [
    { "heading": "Section 1 heading", "body": "Concrete practical explanation (80-120 words)" },
    { "heading": "Section 2 heading", "body": "Step-by-step actionable guide with concrete numbers/examples (90-140 words)" },
    { "heading": "Section 3 heading", "body": "How to automate this instantly using DocForge AI free tool (60-90 words)" }
  ]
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
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.title || !Array.isArray(parsed.sections) || parsed.sections.length < 2) {
      return null;
    }
    return { ...parsed, source: `gemini:${model}` };
  } catch {
    return null;
  }
}

function buildEditorialFallback(candidate) {
  const isVi = candidate.lang === "vi";
  return {
    title: candidate.topic,
    excerpt: isVi
      ? `Hướng dẫn chi tiết cách giải quyết bài toán ${candidate.keywords[0]} nhanh chóng, giảm lỗi thủ công và áp dụng ngay công cụ miễn phí trên DocForge AI.`
      : `Practical step-by-step guide to ${candidate.keywords[0]} with zero manual formatting errors using DocForge AI's free browser toolkit.`,
    source: "editorial-template",
    sections: isVi
      ? [
          {
            heading: "Vì sao quy trình thủ công thường mất thời gian và dễ sai sót?",
            body: `Khi xử lý ${candidate.keywords[0]} theo cách thủ công, người làm thường tốn từ 30 đến 90 phút cho việc định dạng, kiểm tra trùng lặp và đối chiếu từng dòng dữ liệu. Chỉ một sai lệch nhỏ về định dạng chữ, số liệu hoặc thiếu từ khóa quan trọng cũng có thể ảnh hưởng trực tiếp tới kết quả công việc.`,
          },
          {
            heading: "Quy trình 3 bước chuẩn hóa nhanh trong 5 phút",
            body: `Bước 1: Tập hợp dữ liệu đầu vào gốc gọn gàng theo từng mục rõ ràng. Bước 2: Dùng công cụ tự động kiểm tra và lọc các lỗi phổ biến (${candidate.keywords.join(", ")}). Bước 3: Xuất tệp kết quả chuẩn hóa (UTF-8 / PDF / báo cáo rõ ràng) và kiểm tra lại một lượt trước khi gửi đi.`,
          },
          {
            heading: "Thực hành ngay miễn phí trên DocForge AI",
            body: `Bạn có thể mở ngay công cụ ${candidate.toolTarget} miễn phí ngay trên trình duyệt tại DocForge AI để chạy thử dữ liệu thật của mình. Khi cần mở khóa không giới hạn số lượng và tải trọn bộ mẫu chuyên nghiệp, gói Pro Pass sẽ tự động kích hoạt trong 3 giây qua VietQR.`,
          },
        ]
      : [
          {
            heading: "Why Manual Workflows Cost Hours Every Week",
            body: `Handling ${candidate.keywords[0]} manually often requires repetitive copying, formatting fixes, and error-prone line-by-line checks. Small formatting inconsistencies or missing terms can undermine professional deliverables and waste valuable focus time.`,
          },
          {
            heading: "A Repeatable 3-Step Automation Workflow",
            body: `Step 1: Prepare your raw input cleanly in plain text or CSV format. Step 2: Run an automated validation pass covering key areas (${candidate.keywords.join(", ")}). Step 3: Export a clean, ready-to-use deliverable (UTF-8 CSV, print-ready PDF, or Anki deck) and review key metrics before sharing.`,
          },
          {
            heading: "Run It Instantly in Your Browser",
            body: `Launch the free ${candidate.toolTarget} tool on DocForge AI right now without installing desktop software. Upgrade to DocForge Pro Pass ($4.99) anytime for unlimited rows, full reports, and watermark-free exports.`,
          },
        ],
  };
}

export async function generateSeoPosts(maxNewPosts = Number(process.env.SEO_POSTS_PER_RUN || 1)) {
  const existing = fs.existsSync(SEO_FILE)
    ? JSON.parse(fs.readFileSync(SEO_FILE, "utf8"))
    : [];
  const existingSlugs = new Set(existing.map((p) => p.slug));

  const radar = await discoverTopics();
  const created = [];

  for (const candidate of radar.candidates) {
    if (created.length >= maxNewPosts) break;
    const baseSlug = slugify(candidate.topic);
    if (existingSlugs.has(baseSlug)) continue;

    const generated =
      (await generateWithGemini(candidate, radar.liveSignals)) ||
      buildEditorialFallback(candidate);

    const newPost = {
      slug: baseSlug,
      lang: candidate.lang,
      title: generated.title,
      excerpt: generated.excerpt,
      publishedAt: new Date().toISOString(),
      toolTarget: candidate.toolTarget,
      keywords: candidate.keywords,
      source: generated.source,
      sections: generated.sections,
    };

    existing.unshift(newPost);
    existingSlugs.add(baseSlug);
    created.push(newPost);
  }

  if (created.length > 0) {
    fs.writeFileSync(SEO_FILE, JSON.stringify(existing, null, 2), "utf8");
  }

  return {
    topicsDiscovered: radar.liveSignalsCount + radar.candidates.length,
    created,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await generateSeoPosts();
  console.log("SEO Generator Result:", JSON.stringify(result, null, 2));
}
