"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getTierDisplayName,
  getTierEntitlements,
  hasTierAccess,
  normalizeTier,
  type PlanTier,
  type TierEntitlements,
} from "@/lib/entitlements";

export type Locale = "vi" | "en";

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  licenseKey: string;
  proTier: string | null;
  tier: PlanTier;
  isPro: boolean;
  entitlements: TierEntitlements;
  hasTier: (required: PlanTier) => boolean;
  utmSource: string;
  activateLicense: (key: string) => Promise<{ ok: boolean; message: string; tier?: PlanTier }>;
  clearLicense: () => void;
  trackClientEvent: (eventType: string, toolName?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("vi");
  const [licenseKey, setLicenseKey] = useState<string>("");
  const [proTier, setProTier] = useState<string | null>(null);
  const [utmSource, setUtmSource] = useState<string>("direct");

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem("docforge_locale");
      if (savedLocale === "vi" || savedLocale === "en") {
        setLocaleState(savedLocale);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const utm = urlParams.get("utm_source") || sessionStorage.getItem("docforge_utm") || "direct";
      setUtmSource(utm);
      sessionStorage.setItem("docforge_utm", utm);

      const savedKey = localStorage.getItem("docforge_license_key");
      if (savedKey) {
        fetch(`/api/license/verify?key=${encodeURIComponent(savedKey)}`, { cache: "no-store" })
          .then(async (r) => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) }))
          .then(({ ok, data }) => {
            if (ok && data.valid) {
              setLicenseKey(savedKey);
              setProTier(data.tier || "PRO");
            } else if (ok && data.valid === false) {
              // Only purge saved key on definitive invalid/revoked response — never on transient 5xx/503 outage
              localStorage.removeItem("docforge_license_key");
            }
          })
          .catch(() => {});
      }

      // Track initial pageview once per route load
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: "pageview",
          locale: savedLocale || "vi",
          utm_source: utm,
          path: window.location.pathname,
        }),
      }).catch(() => {});
    } catch {
      // Ignore storage failures in restricted browsers
    }
  }, []);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    try {
      localStorage.setItem("docforge_locale", loc);
    } catch {}
  };

  const activateLicense = async (key: string) => {
    const trimmed = key
      .trim()
      .replace(/^["'`\u201C\u201D\u2018\u2019]+|["'`\u201C\u201D\u2018\u2019]+$/g, "")
      .trim()
      .toUpperCase();
    if (!trimmed) {
      return {
        ok: false,
        message: locale === "vi" ? "Vui lòng nhập mã License Key." : "Please enter a License Key.",
      };
    }
    try {
      const res = await fetch(`/api/license/verify?key=${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status >= 500) {
        return {
          ok: false,
          message:
            locale === "vi"
              ? "Hệ thống xác thực tạm gián đoạn. Vui lòng thử lại sau vài giây."
              : "License verification is temporarily unavailable. Please retry shortly.",
        };
      }
      if (res.ok && data.valid) {
        const resolvedTier = normalizeTier(data.tier || "PRO");
        setLicenseKey(trimmed);
        setProTier(resolvedTier);
        try {
          localStorage.setItem("docforge_license_key", trimmed);
        } catch {
          // Restricted browser storage (e.g. Safari Private mode) — keep active in session memory
        }
        const label = getTierDisplayName(resolvedTier, locale);
        return {
          ok: true,
          tier: resolvedTier,
          message:
            locale === "vi"
              ? `Kích hoạt thành công gói ${label}! Đã mở khóa quyền lợi công cụ & tài nguyên tương ứng.`
              : `Activated ${label}! Your tier tools and downloadable kit are now unlocked.`,
        };
      }
      if (typeof data.error === "string" && /revoked/i.test(data.error)) {
        return {
          ok: false,
          message:
            locale === "vi"
              ? "Mã License Key này đã bị thu hồi. Vui lòng liên hệ hỗ trợ."
              : "This License Key has been revoked. Please contact support.",
        };
      }
      return {
        ok: false,
        message:
          locale === "vi"
            ? "Mã License Key không hợp lệ. Vui lòng kiểm tra lại."
            : "Invalid License Key. Please double-check your code.",
      };
    } catch {
      return {
        ok: false,
        message: locale === "vi" ? "Lỗi kết nối máy chủ." : "Server verification failed.",
      };
    }
  };

  const clearLicense = useCallback(() => {
    setLicenseKey("");
    setProTier(null);
    try {
      localStorage.removeItem("docforge_license_key");
    } catch {}
  }, []);

  const trackClientEvent = (eventType: string, toolName?: string) => {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: eventType,
        tool_name: toolName,
        locale,
        utm_source: utmSource,
        path: typeof window !== "undefined" ? window.location.pathname : "/",
      }),
    }).catch(() => {});
  };

  const tier = normalizeTier(proTier);
  const entitlements = useMemo(() => getTierEntitlements(tier), [tier]);
  const hasTier = useCallback((required: PlanTier) => hasTierAccess(tier, required), [tier]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        licenseKey,
        proTier,
        tier,
        isPro: tier !== "FREE",
        entitlements,
        hasTier,
        utmSource,
        activateLicense,
        clearLicense,
        trackClientEvent,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside LanguageProvider");
  return ctx;
}
