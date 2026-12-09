/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import styles from "@/components/common/settings-sections.module.css";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Wand2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/common/card.tsx";
import { rpc } from "@/lib/rpc/rpc.ts";

export function FFmpegStudioSettings() {
  const { t } = useTranslation();
  const [mp3Bitrate, setMp3Bitrate] = useState(192);
  const [defaultDuration, setDefaultDuration] = useState(10);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifFps, setGifFps] = useState(12);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let br = 192;
      let dur = 10;
      let gw = 480;
      let gf = 12;

      try {
        const v = await rpc.getIntPref("gbrowser.mediastudio.mp3Bitrate");
        if (v === 128 || v === 192 || v === 256 || v === 320) br = v;
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.mediastudio.defaultDuration");
        if (typeof v === "number" && v > 0) dur = Math.min(3600, v);
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.mediastudio.gifWidth");
        if (typeof v === "number") gw = Math.max(120, Math.min(1280, v));
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.mediastudio.gifFps");
        if (typeof v === "number") gf = Math.max(4, Math.min(30, v));
      } catch { /* default */ }

      if (mounted) {
        setMp3Bitrate(br);
        setDefaultDuration(dur);
        setGifWidth(gw);
        setGifFps(gf);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wand2 className="size-5 text-indigo-500" />
          {t("downloader.studioTitle", {
            defaultValue: "Çevrimdışı Medya Stüdyosu (MP3 Dönüştürme, Kırpma ve GIF)",
          })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t("downloader.studioDesc", {
            defaultValue:
              "İndirilen veya bilgisayarınızdan seçilen video dosyalarını sunucuya yüklemeden doğrudan tarayıcı içinde FFmpeg WebAssembly motoruyla MP3 ses dosyasına dönüştürür, kırpar veya yüksek kaliteli GIF üretir.",
          })}
        </p>

        <div className={styles.row}>
          <label htmlFor="pref-studio-mp3-bitrate" className="font-semibold block">
            {t("downloader.mp3Bitrate", {
              defaultValue: "Varsayılan MP3 Ses Kalitesi",
            })}
          </label>
          <select
            id="pref-studio-mp3-bitrate"
            className="px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("downloader.mp3Bitrate", {
              defaultValue: "Varsayılan MP3 Ses Kalitesi",
            })}
            value={String(mp3Bitrate)}
            onChange={async (e) => {
              const val = Number(e.currentTarget.value);
              setMp3Bitrate(val);
              await rpc.setIntPref("gbrowser.mediastudio.mp3Bitrate", val);
            }}
          >
            <option value="128">128 kbps (Standart)</option>
            <option value="192">192 kbps (Önerilen)</option>
            <option value="256">256 kbps (Yüksek)</option>
            <option value="320">320 kbps (Stüdyo Kalitesi)</option>
          </select>
        </div>

        <div className={styles.row}>
          <label htmlFor="pref-studio-duration" className="font-semibold block">
            {t("downloader.defaultDuration", {
              defaultValue: "Varsayılan Kırpma / GIF Süresi (saniye)",
            })}
          </label>
          <input
            id="pref-studio-duration"
            type="number"
            min="1"
            max="600"
            className="w-28 px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("downloader.defaultDuration", {
              defaultValue: "Varsayılan Kırpma / GIF Süresi (saniye)",
            })}
            value={defaultDuration}
            onChange={async (e) => {
              const val = Math.max(1, Math.min(600, Number(e.currentTarget.value) || 10));
              setDefaultDuration(val);
              await rpc.setIntPref("gbrowser.mediastudio.defaultDuration", val);
            }}
          />
        </div>

        <div className={styles.row}>
          <label htmlFor="pref-studio-gif-width" className="font-semibold block">
            {t("downloader.gifWidth", {
              defaultValue: "Varsayılan GIF Genişliği (piksel)",
            })}
          </label>
          <input
            id="pref-studio-gif-width"
            type="number"
            min="120"
            max="1280"
            step="20"
            className="w-28 px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("downloader.gifWidth", {
              defaultValue: "Varsayılan GIF Genişliği (piksel)",
            })}
            value={gifWidth}
            onChange={async (e) => {
              const val = Math.max(120, Math.min(1280, Number(e.currentTarget.value) || 480));
              setGifWidth(val);
              await rpc.setIntPref("gbrowser.mediastudio.gifWidth", val);
            }}
          />
        </div>

        <div className={styles.row}>
          <label htmlFor="pref-studio-gif-fps" className="font-semibold block">
            {t("downloader.gifFps", {
              defaultValue: "Varsayılan GIF Kare Hızı (FPS)",
            })}
          </label>
          <input
            id="pref-studio-gif-fps"
            type="number"
            min="4"
            max="30"
            className="w-28 px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("downloader.gifFps", {
              defaultValue: "Varsayılan GIF Kare Hızı (FPS)",
            })}
            value={gifFps}
            onChange={async (e) => {
              const val = Math.max(4, Math.min(30, Number(e.currentTarget.value) || 12));
              setGifFps(val);
              await rpc.setIntPref("gbrowser.mediastudio.gifFps", val);
            }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
