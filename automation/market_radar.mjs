// Cỗ máy 2 — Step 1: Market Radar (Public RSS topic discovery for VI + EN)
// Uses legitimate public RSS feeds only; graceful offline fallback.

import { pathToFileURL } from "url";

const CURATED_TOPIC_BACKLOG = [
  {
    lang: "vi",
    toolTarget: "invoice-qr",
    topic: "Cách tạo báo giá dịch vụ kèm mã VietQR chuyên nghiệp cho Freelancer 2026",
    keywords: ["tạo báo giá freelancer", "hóa đơn gắn VietQR", "mẫu báo giá dịch vụ PDF", "thu tiền tự động"],
  },
  {
    lang: "en",
    toolTarget: "csv-cleaner",
    topic: "How to Clean Messy CSV Files and Remove Duplicates Before Importing to Excel",
    keywords: ["clean CSV online", "remove duplicate rows CSV", "Excel UTF-8 BOM fix", "spreadsheet cleanup"],
  },
  {
    lang: "vi",
    toolTarget: "quiz-maker",
    topic: "Biến ghi chú môn học thành bộ câu hỏi trắc nghiệm và Flashcard Anki tự động",
    keywords: ["tạo đề trắc nghiệm từ ghi chú", "xuất flashcard Anki CSV", "phương pháp Active Recall", "ôn thi đại học hiệu quả"],
  },
  {
    lang: "en",
    toolTarget: "invoice-qr",
    topic: "Freelance Invoice Checklist: 5 Terms That Prevent Late Client Payments",
    keywords: ["freelance invoice template", "prevent late payments", "quotation checklist", "freelance billing PDF"],
  },
  {
    lang: "vi",
    toolTarget: "cv-ats",
    topic: "Checklist 10 lỗi định dạng khiến CV sinh viên mới ra trường bị hệ thống ATS loại",
    keywords: ["CV sinh viên mới ra trường", "lỗi ATS hay gặp", "chấm điểm CV online", "viết CV ngành kỹ thuật"],
  },
  {
    lang: "en",
    toolTarget: "cv-ats",
    topic: "ATS Resume Keywords Guide: How to Match Job Descriptions Without Keyword Stuffing",
    keywords: ["ATS resume keywords", "tailor resume to job description", "resume score checker", "career optimization"],
  },
  {
    lang: "vi",
    toolTarget: "csv-cleaner",
    topic: "Chuẩn hóa số điện thoại Việt Nam (09x / +84) hàng loạt trong file danh sách khách hàng",
    keywords: ["chuẩn hóa số điện thoại Excel", "sửa lỗi mất số 0 đầu Excel", "lọc trùng số điện thoại CSV"],
  },
  {
    lang: "en",
    toolTarget: "quiz-maker",
    topic: "Active Recall Study Workflow: Convert Lecture Outlines Into Practice Tests Fast",
    keywords: ["active recall quiz generator", "convert notes to quiz", "Anki deck CSV maker", "exam prep tools"],
  },
];

async function fetchRssTitles(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "DocForgeAI-ResearchBot/1.0 (+https://github.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    const matches = [...xml.matchAll(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/gi)]
      .map((m) => m[1].trim())
      .filter((t) => t.length > 15 && !/^(Reddit|Hacker News|Google News|DEV Community)/i.test(t));
    return matches.slice(0, 8);
  } catch {
    return [];
  }
}

export async function discoverTopics() {
  const feeds = [
    "https://hnrss.org/newest?q=resume+OR+spreadsheet+OR+csv+OR+invoice&count=6",
    "https://dev.to/feed/tag/productivity",
  ];

  const liveSignals = [];
  for (const url of feeds) {
    const titles = await fetchRssTitles(url);
    liveSignals.push(...titles);
  }

  return {
    liveSignalsCount: liveSignals.length,
    liveSignals: liveSignals.slice(0, 10),
    candidates: CURATED_TOPIC_BACKLOG,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await discoverTopics();
  console.log(JSON.stringify(res, null, 2));
}
