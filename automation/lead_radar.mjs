// Cỗ máy 2 — Step 4: Ethical Lead Radar (Public RSS Discovery + Human-in-the-Loop Drafts)
// Discovers public questions relevant to our 4 tools and drafts helpful replies for owner review.
// ZERO auto-spamming!

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { pathToFileURL } from "url";

const LEADS_FILE = path.join(process.cwd(), "data", "leads.json");

const PUBLIC_FEEDS = [
  { source: "HN Ask", url: "https://hnrss.org/ask?count=20" },
  { source: "HN Show/New", url: "https://hnrss.org/newest?q=resume+OR+csv+OR+excel+OR+invoice+OR+flashcards&count=12" },
  { source: "StackOverflow Excel/CSV", url: "https://stackoverflow.com/feeds/tag?tagnames=excel+csv&sort=newest" },
  { source: "Dev.to Career", url: "https://dev.to/feed/tag/career" },
  { source: "Reddit r/resumes", url: "https://www.reddit.com/r/resumes/new/.rss?limit=10" },
  { source: "Reddit r/excel", url: "https://www.reddit.com/r/excel/new/.rss?limit=10" },
];

function matchTool(title) {
  const lower = title.toLowerCase();
  if (/resume|cv|ats|job description|interview|hiring/.test(lower)) return "cv-ats";
  if (/csv|excel|spreadsheet|duplicate|clean data|utf-8|column/.test(lower)) return "csv-cleaner";
  if (/flashcard|anki|study|exam|quiz|lecture notes/.test(lower)) return "quiz-maker";
  if (/invoice|quote|quotation|billing|client pay|freelance/.test(lower)) return "invoice-qr";
  return null;
}

function buildHelpfulDraft(tool, title, siteUrl) {
  const link = `${siteUrl}/?utm_source=community_lead#tools`;
  switch (tool) {
    case "cv-ats":
      return `Quick tip on "${title}": mirror exact hard-skill phrasing from the job description in your Skills and top 3 Experience bullets, and quantify at least 3 results with concrete numbers (% or time saved). If helpful, I built a free no-signup browser ATS keyword scorer you can run locally in 30 seconds: ${link}`;
    case "csv-cleaner":
      return `For cleaning messy CSV/Excel lists, watch out for trailing whitespace, inconsistent phone/email casing, and missing UTF-8 BOM headers (which break accented characters in Excel). I made a free client-side CSV cleaner that deduplicates and exports Excel-safe UTF-8 CSVs right in the browser: ${link}`;
    case "quiz-maker":
      return `Active recall works much faster if you convert "Term: Definition" lines straight into self-test questions and Anki decks. You can paste your summary notes into this free browser tool to generate practice quizzes & Anki CSV flashcards: ${link}`;
    default:
      return `Clear scope, milestone terms (50% deposit / 50% final), and a direct QR/payment link on the PDF invoice drastically speed up client payments. Here is a free browser invoice & VietQR PDF generator if you want a clean starting template: ${link}`;
  }
}

function parseEntries(xml) {
  const entries = [];
  // Atom <entry> (Reddit)
  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)) {
    const block = match[1];
    const title = (block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "")
      .replace(/<!\[CDATA\[|\]\]>/g, "")
      .replace(/&amp;/g, "&")
      .trim();
    const url = block.match(/<link[^>]*href="([^"]+)"/i)?.[1] || "";
    if (title && url) entries.push({ title, url });
  }
  // RSS <item> (HN RSS)
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = match[1];
    const title = (block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "")
      .replace(/<!\[CDATA\[|\]\]>/g, "")
      .replace(/&amp;/g, "&")
      .trim();
    const url = (block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "").trim();
    if (title && url) entries.push({ title, url });
  }
  return entries;
}

export async function runLeadRadar() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const existing = fs.existsSync(LEADS_FILE)
    ? JSON.parse(fs.readFileSync(LEADS_FILE, "utf8"))
    : [];
  const existingIds = new Set(existing.map((l) => l.id));
  const newlyFound = [];

  for (const feed of PUBLIC_FEEDS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(feed.url, {
        signal: controller.signal,
        headers: { "User-Agent": "DocForgeAI-LeadRadar/1.0 (ethical RSS reader)" },
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const xml = await res.text();
      const entries = parseEntries(xml);

      for (const entry of entries) {
        const matchedTool = matchTool(entry.title);
        if (!matchedTool) continue;
        const id = crypto.createHash("sha1").update(entry.url).digest("hex").slice(0, 12);
        if (existingIds.has(id)) continue;

        const lead = {
          id,
          source: feed.source,
          title: entry.title.slice(0, 180),
          url: entry.url,
          matched_tool: matchedTool,
          draft_reply: buildHelpfulDraft(matchedTool, entry.title.slice(0, 80), siteUrl),
          status: "NEW",
          discovered_at: new Date().toISOString(),
        };
        existing.unshift(lead);
        existingIds.add(id);
        newlyFound.push(lead);
        if (newlyFound.length >= 6) break;
      }
    } catch {
      // Skip feed gracefully on network/rate limit
    }
  }

  const trimmed = existing.slice(0, 60);
  fs.writeFileSync(LEADS_FILE, JSON.stringify(trimmed, null, 2), "utf8");
  return { newlyFoundCount: newlyFound.length, newlyFound };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await runLeadRadar();
  console.log("Lead Radar Result:", JSON.stringify(res, null, 2));
}
