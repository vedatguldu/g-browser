/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import styles from "@/components/common/settings-sections.module.css";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Moon, RotateCcw, Plus, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/common/card.tsx";
import { Button } from "../../../../../../libs/ui/button.tsx";
import { rpc } from "@/lib/rpc/rpc.ts";

export function SmartDarkModeSettings() {
  const { t } = useTranslation();
  const [modeState, setModeState] = useState<"off" | "on" | "system">("off");
  const [scheme, setScheme] = useState<0 | 1>(1);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [sepia, setSepia] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [disabledSites, setDisabledSites] = useState<string[]>([]);
  const [newSiteInput, setNewSiteInput] = useState("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      let enabled = false;
      let followSystem = false;
      let sc: 0 | 1 = 1;
      let br = 100;
      let ct = 100;
      let sp = 0;
      let gs = 0;
      let sites: string[] = [];

      try {
        const v = await rpc.getBoolPref("gbrowser.darkreader.enabled");
        if (typeof v === "boolean") enabled = v;
      } catch { /* default */ }
      try {
        const v = await rpc.getBoolPref("gbrowser.darkreader.followSystem");
        if (typeof v === "boolean") followSystem = v;
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.darkreader.mode");
        if (typeof v === "number") sc = v === 0 ? 0 : 1;
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.darkreader.brightness");
        if (typeof v === "number") br = Math.max(50, Math.min(150, v));
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.darkreader.contrast");
        if (typeof v === "number") ct = Math.max(50, Math.min(150, v));
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.darkreader.sepia");
        if (typeof v === "number") sp = Math.max(0, Math.min(100, v));
      } catch { /* default */ }
      try {
        const v = await rpc.getIntPref("gbrowser.darkreader.grayscale");
        if (typeof v === "number") gs = Math.max(0, Math.min(100, v));
      } catch { /* default */ }
      try {
        const raw = await rpc.getStringPref("gbrowser.darkreader.disabledSites");
        if (typeof raw === "string" && raw.trim()) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            sites = parsed.filter((x): x is string => typeof x === "string");
          }
        }
      } catch { /* default */ }

      if (mounted) {
        setModeState(enabled ? "on" : followSystem ? "system" : "off");
        setScheme(sc);
        setBrightness(br);
        setContrast(ct);
        setSepia(sp);
        setGrayscale(gs);
        setDisabledSites(sites);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleModeChange = async (next: "off" | "on" | "system") => {
    setModeState(next);
    await rpc.setBoolPref("gbrowser.darkreader.enabled", next === "on");
    await rpc.setBoolPref("gbrowser.darkreader.followSystem", next === "system");
  };

  const handleSchemeChange = async (next: 0 | 1) => {
    setScheme(next);
    await rpc.setIntPref("gbrowser.darkreader.mode", next);
  };

  const handleReset = async () => {
    setScheme(1);
    setBrightness(100);
    setContrast(100);
    setSepia(0);
    setGrayscale(0);
    await rpc.setIntPref("gbrowser.darkreader.mode", 1);
    await rpc.setIntPref("gbrowser.darkreader.brightness", 100);
    await rpc.setIntPref("gbrowser.darkreader.contrast", 100);
    await rpc.setIntPref("gbrowser.darkreader.sepia", 0);
    await rpc.setIntPref("gbrowser.darkreader.grayscale", 0);
  };

  const handleAddExcludedSite = async () => {
    let host = newSiteInput.trim().toLowerCase();
    if (!host) return;
    try {
      if (host.includes("://")) {
        host = new URL(host).hostname.toLowerCase();
      } else {
        host = host.split("/")[0];
      }
    } catch { /* keep trimmed */ }
    if (!host || disabledSites.includes(host)) {
      setNewSiteInput("");
      return;
    }
    const next = [...disabledSites, host];
    setDisabledSites(next);
    setNewSiteInput("");
    await rpc.setStringPref(
      "gbrowser.darkreader.disabledSites",
      JSON.stringify(next),
    );
  };

  const handleRemoveExcludedSite = async (site: string) => {
    const next = disabledSites.filter((s) => s !== site);
    setDisabledSites(next);
    await rpc.setStringPref(
      "gbrowser.darkreader.disabledSites",
      JSON.stringify(next),
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Moon className="size-5 text-violet-500" />
            {t("smartDarkMode.cardTitle", {
              defaultValue: "Akıllı Karanlık Mod ve Düşük Görme Kontrast Motoru",
            })}
          </span>
          <Button
            type="button"
            variant="secondary"
            onClick={handleReset}
            aria-label={t("smartDarkMode.resetAria", {
              defaultValue: "Akıllı Karanlık Mod renk ayarlarını sıfırla",
            })}
          >
            <RotateCcw className="size-4 mr-1.5" />
            {t("smartDarkMode.reset", { defaultValue: "Varsayılana Sıfırla" })}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t("smartDarkMode.description", {
            defaultValue:
              "Karanlık teması olmayan web sitelerini dinamik stil analiziyle bozmadan karanlık veya göz yormayan loş görünüme dönüştürür.",
          })}
        </p>

        <div className={styles.row}>
          <label
            htmlFor="pref-darkreader-state"
            className="font-semibold block"
          >
            {t("smartDarkMode.modeLabel", { defaultValue: "Çalışma Modu" })}
          </label>
          <select
            id="pref-darkreader-state"
            className="px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("smartDarkMode.modeLabel", {
              defaultValue: "Çalışma Modu",
            })}
            value={modeState}
            onChange={(e) =>
              handleModeChange(e.currentTarget.value as "off" | "on" | "system")
            }
          >
            <option value="off">
              {t("smartDarkMode.modeOff", { defaultValue: "Kapalı" })}
            </option>
            <option value="on">
              {t("smartDarkMode.modeOn", {
                defaultValue: "Her Sitede Etkin (Karanlık)",
              })}
            </option>
            <option value="system">
              {t("smartDarkMode.modeSystem", {
                defaultValue: "İşletim Sistemi Temasını İzle",
              })}
            </option>
          </select>
        </div>

        <div className={styles.row}>
          <label
            htmlFor="pref-darkreader-scheme"
            className="font-semibold block"
          >
            {t("smartDarkMode.schemeLabel", { defaultValue: "Görünüm Paleti" })}
          </label>
          <select
            id="pref-darkreader-scheme"
            className="px-3 py-1.5 rounded-md border bg-background text-sm"
            aria-label={t("smartDarkMode.schemeLabel", {
              defaultValue: "Görünüm Paleti",
            })}
            value={String(scheme)}
            onChange={(e) =>
              handleSchemeChange(Number(e.currentTarget.value) === 0 ? 0 : 1)
            }
          >
            <option value="1">
              {t("smartDarkMode.schemeDark", { defaultValue: "Karanlık Tema" })}
            </option>
            <option value="0">
              {t("smartDarkMode.schemeDim", {
                defaultValue: "Yumuşak Loş / Okuma",
              })}
            </option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="pref-darkreader-brightness">
                {t("smartDarkMode.brightness", { defaultValue: "Parlaklık" })}
              </label>
              <span>%{brightness}</span>
            </div>
            <input
              id="pref-darkreader-brightness"
              type="range"
              min="50"
              max="150"
              step="5"
              className="w-full"
              aria-label={t("smartDarkMode.brightness", {
                defaultValue: "Parlaklık",
              })}
              value={brightness}
              onChange={async (e) => {
                const val = Number(e.currentTarget.value);
                setBrightness(val);
                await rpc.setIntPref("gbrowser.darkreader.brightness", val);
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="pref-darkreader-contrast">
                {t("smartDarkMode.contrast", { defaultValue: "Kontrast" })}
              </label>
              <span>%{contrast}</span>
            </div>
            <input
              id="pref-darkreader-contrast"
              type="range"
              min="50"
              max="150"
              step="5"
              className="w-full"
              aria-label={t("smartDarkMode.contrast", {
                defaultValue: "Kontrast",
              })}
              value={contrast}
              onChange={async (e) => {
                const val = Number(e.currentTarget.value);
                setContrast(val);
                await rpc.setIntPref("gbrowser.darkreader.contrast", val);
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="pref-darkreader-sepia">
                {t("smartDarkMode.sepia", {
                  defaultValue: "Sepya (Göz Konforu)",
                })}
              </label>
              <span>%{sepia}</span>
            </div>
            <input
              id="pref-darkreader-sepia"
              type="range"
              min="0"
              max="100"
              step="5"
              className="w-full"
              aria-label={t("smartDarkMode.sepia", {
                defaultValue: "Sepya (Göz Konforu)",
              })}
              value={sepia}
              onChange={async (e) => {
                const val = Number(e.currentTarget.value);
                setSepia(val);
                await rpc.setIntPref("gbrowser.darkreader.sepia", val);
              }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-sm font-medium">
              <label htmlFor="pref-darkreader-grayscale">
                {t("smartDarkMode.grayscale", { defaultValue: "Gri Tonlama" })}
              </label>
              <span>%{grayscale}</span>
            </div>
            <input
              id="pref-darkreader-grayscale"
              type="range"
              min="0"
              max="100"
              step="5"
              className="w-full"
              aria-label={t("smartDarkMode.grayscale", {
                defaultValue: "Gri Tonlama",
              })}
              value={grayscale}
              onChange={async (e) => {
                const val = Number(e.currentTarget.value);
                setGrayscale(val);
                await rpc.setIntPref("gbrowser.darkreader.grayscale", val);
              }}
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t">
          <label
            htmlFor="pref-darkreader-add-site"
            className="text-sm font-semibold block"
          >
            {t("smartDarkMode.excludedSites", {
              defaultValue: "Devre Dışı Bırakılan Siteler (İstisna Listesi)",
            })}
          </label>
          <div className="flex gap-2">
            <input
              id="pref-darkreader-add-site"
              type="text"
              placeholder="ornek.com"
              className="flex-1 px-3 py-1.5 rounded-md border bg-background text-sm"
              aria-label={t("smartDarkMode.addSiteAria", {
                defaultValue: "İstisna listesine eklenecek alan adı",
              })}
              value={newSiteInput}
              onChange={(e) => setNewSiteInput(e.currentTarget.value)}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddExcludedSite}
              aria-label={t("smartDarkMode.addSiteBtn", {
                defaultValue: "Siteyi İstisnalara Ekle",
              })}
            >
              <Plus className="size-4 mr-1" />
              {t("smartDarkMode.add", { defaultValue: "Ekle" })}
            </Button>
          </div>
          {disabledSites.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-1">
              {disabledSites.map((site) => (
                <li
                  key={site}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium"
                >
                  <span>{site}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExcludedSite(site)}
                    aria-label={`${site} ${t("smartDarkMode.removeSite", {
                      defaultValue: "alan adını istisna listesinden kaldır",
                    })}`}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
