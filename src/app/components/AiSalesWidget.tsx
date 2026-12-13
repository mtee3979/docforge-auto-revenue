"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MessageSquare, Send, X, Bot } from "lucide-react";
import { useApp } from "./LanguageProvider";

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
}

export function AiSalesWidget() {
  const { locale, trackClientEvent } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text:
        locale === "vi"
          ? "Chào bạn! Tôi là trợ lý AI 24/7 của DocForge. Bạn đang cần chấm điểm CV ATS, làm sạch Excel/CSV, tạo đề ôn thi hay báo giá VietQR? Hỏi tôi bất cứ điều gì về công cụ hoặc gói Pro (49k VNĐ / 4.99 USD) nhé!"
          : "Hi! I am DocForge's 24/7 AI Sales Assistant. Looking to score your ATS resume, clean Excel/CSV data, make Anki quizzes, or unlock Pro ($4.99)? Ask me anything!",
    },
  ]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const nextMessages: ChatMsg[] = [...messages, { role: "user", text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    trackClientEvent("ai_chat");

    try {
      const res = await fetch("/api/ai-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, locale }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            data.reply ||
            (locale === "vi"
              ? "Bạn có thể dùng thử miễn phí 4 công cụ ngay trên trang chủ, hoặc nâng cấp Pro Pass (49.000 VNĐ / 4.99 USD) để mở khóa không giới hạn!"
              : "You can try all 4 tools free right now, or upgrade to Pro Pass ($4.99) for unlimited access and instant downloads."),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            locale === "vi"
              ? "Hệ thống đang bận nhẹ, bạn có thể bấm trực tiếp vào Nâng cấp Pro (49k VNĐ qua VietQR tự động 3 giây) hoặc hỏi lại nhé!"
              : "Connection hiccup — you can upgrade directly on our Checkout page with instant license delivery.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="no-print fixed right-5 bottom-5 z-40">
      {open ? (
        <div className="flex h-[440px] w-[340px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[370px]">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-emerald-400" />
              <div>
                <p className="text-sm font-bold">DocForge AI Sales 24/7</p>
                <p className="text-[11px] text-slate-300">
                  {locale === "vi" ? "Tư vấn & chốt đơn tự động" : "Automated Sales Assistant"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === "user"
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500">
                {locale === "vi" ? "AI đang trả lời..." : "AI is typing..."}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 bg-white p-2.5">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <Link
                href="/checkout?product=pro-pass"
                className="font-semibold text-indigo-600 hover:underline"
              >
                {locale === "vi" ? "-> Mua Pro tự động (VietQR / PayPal)" : "-> Instant Pro Checkout"}
              </Link>
              <span className="text-slate-400">24/7 Cloud</span>
            </div>
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={locale === "vi" ? "Hỏi giá, cách dùng, thanh toán..." : "Ask pricing, tools, checkout..."}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center rounded-lg bg-slate-900 px-3 py-1.5 text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-105 hover:bg-slate-800"
        >
          <MessageSquare className="h-4 w-4 text-emerald-400" />
          <span>{locale === "vi" ? "Tư vấn AI 24/7" : "AI Sales 24/7"}</span>
        </button>
      )}
    </div>
  );
}
