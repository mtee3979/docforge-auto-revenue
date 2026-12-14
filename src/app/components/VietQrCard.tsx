"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle, Download, RefreshCw } from "lucide-react";

interface VietQrCardProps {
  qrUrl: string;
  emvQrPayload?: string | null;
  configured?: boolean;
  bankId: string;
  accountNo: string;
  memo: string;
  locale: "vi" | "en";
}

export function VietQrCard({
  qrUrl,
  emvQrPayload,
  configured = true,
  bankId,
  accountNo,
  memo,
  locale,
}: VietQrCardProps) {
  const [useLocalFallback, setUseLocalFallback] = useState(false);
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const [localPngUrl, setLocalPngUrl] = useState("");
  const [localQrErr, setLocalQrErr] = useState(false);

  useEffect(() => {
    setUseLocalFallback(false);
    setRemoteLoaded(false);
    setLocalQrErr(false);
    if (!emvQrPayload) {
      setLocalPngUrl("");
      return;
    }
    let active = true;
    QRCode.toDataURL(emvQrPayload, {
      errorCorrectionLevel: "M",
      margin: 3,
      width: 512,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setLocalPngUrl(url);
      })
      .catch(() => {
        if (active) setLocalQrErr(true);
      });
    return () => {
      active = false;
    };
  }, [emvQrPayload, qrUrl]);

  // Auto-switch to the bit-for-bit identical local NAPAS247 EMVCo PNG if img.vietqr.io stalls > 4.5s
  useEffect(() => {
    if (!qrUrl || !localPngUrl || remoteLoaded || useLocalFallback) return;
    const timer = setTimeout(() => {
      setUseLocalFallback(true);
    }, 4500);
    return () => clearTimeout(timer);
  }, [qrUrl, localPngUrl, remoteLoaded, useLocalFallback]);

  if (!configured) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-amber-300 bg-amber-50 p-4 text-center text-xs text-amber-900">
        <AlertTriangle className="h-6 w-6 text-amber-600" />
        <p className="mt-2 font-bold">
          {locale === "vi"
            ? "Tài khoản nhận tiền VietQR chưa được cấu hình hoàn chỉnh"
            : "VietQR receiving account is not configured yet"}
        </p>
        <p className="mt-1 text-[11px]">
          {locale === "vi"
            ? "Vui lòng chọn cổng Global (PayPal) hoặc liên hệ quản trị viên."
            : "Please use Global (PayPal) or Solana Devnet checkout."}
        </p>
      </div>
    );
  }

  const showLocal = useLocalFallback || !qrUrl;

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      {showLocal ? (
        localPngUrl ? (
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={localPngUrl}
              alt={`VietQR ${bankId} ${accountNo}`}
              className="h-56 w-56 rounded-lg border border-slate-200 bg-white p-2 object-contain"
            />
            <span className="mt-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
              {locale === "vi"
                ? "Mã QR chuẩn NAPAS247 (Tạo nội bộ dự phòng — Quét mọi App Ngân hàng)"
                : "Offline NAPAS247 EMVCo QR (Scannable by all VN Banking Apps)"}
            </span>
          </div>
        ) : localQrErr ? (
          <div className="flex h-48 w-56 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 p-3 text-center text-xs text-amber-900">
            {locale === "vi"
              ? "Không tải được hình QR. Bạn có thể chuyển khoản thủ công bằng STK và Nội dung CK bên dưới."
              : "QR image unavailable. Please transfer using the exact Account No & Memo below."}
          </div>
        ) : (
          <div className="flex h-56 w-56 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-400">
            {locale === "vi" ? "Đang tạo mã QR..." : "Generating QR..."}
          </div>
        )
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={qrUrl}
          alt={`VietQR ${bankId} ${accountNo}`}
          onLoad={() => setRemoteLoaded(true)}
          onError={() => setUseLocalFallback(true)}
          className="h-60 w-56 rounded-lg bg-white p-1 object-contain shadow-xs"
        />
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
        {localPngUrl && (
          <a
            href={localPngUrl}
            download={`VietQR-${bankId}-${memo}.png`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Download className="h-3 w-3" />
            {locale === "vi" ? "Tải ảnh QR (.png)" : "Save QR (.png)"}
          </a>
        )}
        {localPngUrl && qrUrl && (
          <button
            type="button"
            onClick={() => setUseLocalFallback((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw className="h-3 w-3" />
            {showLocal
              ? locale === "vi"
                ? "Dùng QR VietQR.io"
                : "Use VietQR.io"
              : locale === "vi"
              ? "QR lỗi? Dùng QR dự phòng"
              : "Switch to Offline QR"}
          </button>
        )}
      </div>
    </div>
  );
}
