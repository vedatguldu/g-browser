/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import styles from "@/components/common/settings-sections.module.css";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/common/card.tsx";
import { Switch } from "@/components/common/switch.tsx";
import { rpc } from "@/lib/rpc/rpc.ts";

export function ReaderClipperSettings() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<"light" | "sepia" | "dark">("sepia");
  const [fontFamily, setFontFamily] = useState<"sans" | "serif" | "mono">("sans");
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(175);
  const [includeMetadata, setIncludeMetadata] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let th: "light" | "sepia" | "dark" = "sepia";
      let ff: "sans" | "serif" | "mono" = "sans";
      let fs = 18;
      let lh = 175;
      let meta = true;

      try {
        const v = await rpc.getStringPref("gbrowser.reader.theme");
        if (v === "light" || v === "sepia" || v === "dark") th = v;
      } catch { /* default */ }
      try {
        const v = await rpc.getStringPref("gbrowser.reader.fontFamily");
        if (v === "sans" || v === "serif" || v === "mono") ff = v;
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.reader.fontSize");
        if (typeof v === "number") fs = Math.max(14, Math.min(28, v));
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.reader.lineHeight");
        if (typeof v === "number") lh = Math.max(130, Math.min(220, v));
      } catch { /* default */ }
      try {
        const v = await rpc.getBoolPref("gbrowser.reader.includeMetadata");
        if (typeof v === "boolean") meta = v;
      } catch { /* default */ }

      if (mounted) {
        setTheme(th);
        setFontFamily(ff);
        setFontSize(fs);
        setLineHeight(lh);
        setIncludeMetadata(meta);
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
          <BookOpen className="size-5 text-emerald-600" />
          {t("readerClipper.cardTitle", {
            defaultValue: "Gelişmiş Okuma Modu, Web Kırpıcı ve Not Stüdyosu",
          })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t("readerClipper.description", {
            defaultValue:
              "Makaleleri reklamlardan arındırarak sade okuma görünümünde açar (Alt+Shift+R) ve tek tıkla G-Browser Zengin Not Stüdyosuna veya Markdown dosyasına aktarır (Alt+Shift+C).",
          })}
        </p>

        <div className={styles.row}>
          <label htmlFor="pref-reader-theme" className="font-semibold block">
            {t("readerClipper.themeLabel", {
              defaultValue: "Varsayılan Okuma Teması",
            })}
          </label>
          <select
            id="pref-reader-theme"
            className="px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("readerClipper.themeLabel", {
              defaultValue: "Varsayılan Okuma Teması",
            })}
            value={theme}
            onChange={async (e) => {
              const val = e.currentTarget.value as "light" | "sepia" | "dark";
              setTheme(val);
              await rpc.setStringPref("gbrowser.reader.theme", val);
            }}
          >
            <option value="light">
              {t("readerClipper.themeLight", { defaultValue: "Açık" })}
            </option>
            <option value="sepia">
              {t("readerClipper.themeSepia", {
                defaultValue: "Sepya (Önerilen)",
              })}
            </option>
            <option value="dark">
              {t("readerClipper.themeDark", { defaultValue: "Karanlık" })}
            </option>
          </select>
        </div>

        <div className={styles.row}>
          <label htmlFor="pref-reader-font" className="font-semibold block">
            {t("readerClipper.fontLabel", { defaultValue: "Okuma Yazı Tipi" })}
          </label>
          <select
            id="pref-reader-font"
            className="px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("readerClipper.fontLabel", {
              defaultValue: "Okuma Yazı Tipi",
            })}
            value={fontFamily}
            onChange={async (e) => {
              const val = e.currentTarget.value as "sans" | "serif" | "mono";
              setFontFamily(val);
              await rpc.setStringPref("gbrowser.reader.fontFamily", val);
            }}
          >
            <option value="sans">Sans-serif</option>
            <option value="serif">Serif (Kitap Görünümü)</option>
            <option value="mono">Monospace (Teknik / Kod)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="pref-reader-fontsize">
                {t("readerClipper.fontSize", { defaultValue: "Yazı Boyutu" })}
              </label>
              <span>{fontSize} px</span>
            </div>
            <input
              id="pref-reader-fontsize"
              type="range"
              min="14"
              max="28"
              step="1"
              className="w-full"
              aria-label={t("readerClipper.fontSize", {
                defaultValue: "Yazı Boyutu",
              })}
              value={fontSize}
              onChange={async (e) => {
                const val = Number(e.currentTarget.value);
                setFontSize(val);
                await rpc.setIntPref("gbrowser.reader.fontSize", val);
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="pref-reader-lineheight">
                {t("readerClipper.lineHeight", {
                  defaultValue: "Satır Aralığı",
                })}
              </label>
              <span>{(lineHeight / 100).toFixed(2)}</span>
            </div>
            <input
              id="pref-reader-lineheight"
              type="range"
              min="130"
              max="220"
              step="5"
              className="w-full"
              aria-label={t("readerClipper.lineHeight", {
                defaultValue: "Satır Aralığı",
              })}
              value={lineHeight}
              onChange={async (e) => {
                const val = Number(e.currentTarget.value);
                setLineHeight(val);
                await rpc.setIntPref("gbrowser.reader.lineHeight", val);
              }}
            />
          </div>
        </div>

        <div className={styles.row}>
          <div>
            <label
              htmlFor="pref-reader-metadata"
              className="font-semibold block"
            >
              {t("readerClipper.includeMetadata", {
                defaultValue: "Notlara Kırparken Kaynak ve Yazar Bilgisi Ekle",
              })}
            </label>
            <span className="text-xs text-muted-foreground">
              {t("readerClipper.includeMetadataDesc", {
                defaultValue:
                  "Kırpılan makalenin başına sayfa bağlantısı, yazar ve yayın tarihini içeren bir alıntı kartı ekler.",
              })}
            </span>
          </div>
          <Switch
            id="pref-reader-metadata"
            checked={includeMetadata}
            aria-label={t("readerClipper.includeMetadata", {
              defaultValue: "Notlara Kırparken Kaynak ve Yazar Bilgisi Ekle",
            })}
            onChange={async (e) => {
              const checked = e.currentTarget.checked;
              setIncludeMetadata(checked);
              await rpc.setBoolPref("gbrowser.reader.includeMetadata", checked);
            }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
