"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface SolanaPayQrProps {
  uri: string;
  size?: number;
  label?: string;
}

export function SolanaPayQr({ uri, size = 208, label = "Solana Pay Devnet QR" }: SolanaPayQrProps) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [err, setErr] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!uri) {
      setDataUrl("");
      return;
    }
    QRCode.toDataURL(uri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: size,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setErr("");
        }
      })
      .catch(() => {
        if (active) setErr("Could not render Solana Pay QR");
      });
    return () => {
      active = false;
    };
  }, [uri, size]);

  if (err) {
    return (
      <div className="flex h-48 w-48 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-xs text-rose-700">
        {err}
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-400"
      >
        Generating QR...
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={dataUrl}
      alt={label}
      width={size}
      height={size}
      className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
    />
  );
}
