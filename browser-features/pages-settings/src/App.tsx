/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { SidebarProvider } from "@/components/common/sidebar.tsx";
import { useTranslation } from "react-i18next";
import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppSidebar } from "@/components/app-sidebar.tsx";
import { Header } from "@/header/header.tsx";
import useHashSync from "@/hooks/useHashSync.ts";
import { StandardUIProvider } from "../../../libs/ui/standard-provider.tsx";
import { useSettingFocus } from "@/hooks/useSettingFocus.ts";
import {
  ContextMenuAvailabilityGate,
  ContextMenuAvailabilityProvider,
} from "@/lib/experiments/context-menu-availability.tsx";

const Dashboard = lazy(() => import("@/app/dashboard/page.tsx"));
const Design = lazy(() => import("@/app/design/page.tsx"));
const PanelSidebar = lazy(() => import("@/app/sidebar/page.tsx"));
const Backup = lazy(() => import("@/app/backup/page.tsx"));
const Workspaces = lazy(() => import("@/app/workspaces/page.tsx"));
const ProgressiveWebApp = lazy(() => import("@/app/pwa/page.tsx"));
const FloorpOS = lazy(() => import("@/app/floorp-os/page.tsx"));
const About = lazy(() => import("./app/about/noraneko.tsx"));
const ProfileAndAccount = lazy(() => import("@/app/accounts/page.tsx"));
const MouseGesture = lazy(() => import("@/app/gesture/page.tsx"));
const KeyboardShortcut = lazy(() => import("@/app/keyboard-shortcut/page.tsx"));
const ContextMenuSettings = lazy(() => import("@/app/context-menu/page.tsx"));
const Updates = lazy(() => import("@/app/updates/page.tsx"));
const Performance = lazy(() => import("@/app/performance/page.tsx"));
const Privacy = lazy(() => import("@/app/privacy/page.tsx"));
const Downloader = lazy(() => import("@/app/downloader/page.tsx"));
const ChromeExtrasSettings = lazy(() =>
  import("@/app/design/components/ChromeExtrasSettings.tsx").then((module) => ({
    default: module.ChromeExtrasSettings,
  }))
);
const CommandPalette = lazy(() => import("@/app/command-palette/page.tsx"));
const SearchPage = lazy(() => import("@/app/search/page.tsx"));

export default function App() {
  return (
    <ContextMenuAvailabilityProvider>
      <SettingsApp />
    </ContextMenuAvailabilityProvider>
  );
}

function SettingsApp() {
  const location = useLocation();
  const { t, i18n } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = i18n.dir(i18n.language);
  }, [i18n, i18n.language]);
  useHashSync(location.pathname + location.search);
  useSettingFocus(location.pathname, location.search);

  useEffect(() => {
    const path = location.pathname;
    let pageTitle = t("settings.title", { defaultValue: "Settings" });
    if (path.includes("dashboard") || path.includes("home")) {
      pageTitle = t("navigation.home", { defaultValue: "Home" });
    } else if (path.includes("design")) {
      pageTitle = t("navigation.design", { defaultValue: "Design" });
    } else if (path.includes("sidebar")) {
      pageTitle = t("navigation.sidebar", { defaultValue: "Sidebar" });
    } else if (path.includes("workspaces")) {
      pageTitle = t("navigation.workspaces", { defaultValue: "Workspaces" });
    } else if (path.includes("webapps")) {
      pageTitle = t("navigation.webapps", { defaultValue: "Web Apps" });
    } else if (path.includes("command-palette")) {
      pageTitle = t("navigation.commandPalette", { defaultValue: "Command Palette" });
    } else if (path.includes("floorp-os")) {
      pageTitle = t("navigation.floorpOS", { defaultValue: "G-Browser OS" });
    } else if (path.includes("accounts")) {
      pageTitle = t("navigation.accounts", { defaultValue: "Accounts" });
    } else if (path.includes("gesture")) {
      pageTitle = t("navigation.gesture", { defaultValue: "Mouse Gestures" });
    } else if (path.includes("shortcuts")) {
      pageTitle = t("navigation.shortcuts", { defaultValue: "Keyboard Shortcuts" });
    } else if (path.includes("context-menu")) {
      pageTitle = t("navigation.contextMenu", { defaultValue: "Context Menu" });
    } else if (path.includes("performance")) {
      pageTitle = t("navigation.performance", { defaultValue: "Performance" });
    } else if (path.includes("privacy")) {
      pageTitle = t("navigation.privacy", { defaultValue: "Privacy & Security" });
    } else if (path.includes("downloader")) {
      pageTitle = t("navigation.downloader", { defaultValue: "Media Downloader" });
    } else if (path.includes("about")) {
      pageTitle = t("navigation.about", { defaultValue: "About" });
    } else if (path.includes("updates")) {
      pageTitle = t("navigation.updates", { defaultValue: "Updates" });
    } else if (path.includes("search")) {
      pageTitle = t("navigation.search", { defaultValue: "Search" });
    }
    document.title = `${pageTitle} - ${t("settings.title", { defaultValue: "Settings" })}`;
  }, [location.pathname, t]);

  return (
    <SidebarProvider>
      <div className="floorp-settings">
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {document.title}
        </div>
        <a className="floorp-skip" href="#settings-content">
          {t("ui.skipToContent", { defaultValue: "Skip to content" })}
        </a>
        <AppSidebar />
        <StandardUIProvider>
          <div className="floorp-settings-body floorp-standard-ui">
            <Header />
            <main
              id="settings-content"
              tabIndex={-1}
              className="floorp-settings-main"
            >
              <Suspense
                fallback={
                  <p role="status">
                    {t("ui.loading", { defaultValue: "Loading…" })}
                  </p>
                }
              >
                <Routes>
                  <Route
                    path="/"
                    element={<Navigate to="/overview/home" replace />}
                  />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/overview/home" element={<Dashboard />} />
                  <Route path="/features/design" element={<Design />} />
                  <Route
                    path="/features/design/chrome-extras"
                    element={<ChromeExtrasSettings />}
                  />
                  <Route
                    path="/features/design/lepton"
                    element={
                      <Navigate to="/features/design/chrome-extras" replace />
                    }
                  />
                  <Route
                    path="/features/sidebar"
                    element={<PanelSidebar />}
                  />
                  <Route
                    path="/features/workspaces"
                    element={<Workspaces />}
                  />
                  <Route path="/features/backup" element={<Backup />} />
                  <Route
                    path="/features/webapps"
                    element={<ProgressiveWebApp />}
                  />
                  <Route
                    path="/features/command-palette"
                    element={<CommandPalette />}
                  />
                  <Route path="/features/floorp-os" element={<FloorpOS />} />
                  <Route
                    path="/features/accounts"
                    element={<ProfileAndAccount />}
                  />
                  <Route path="features/gesture" element={<MouseGesture />} />
                  <Route
                    path="/features/shortcuts"
                    element={<KeyboardShortcut />}
                  />
                  <Route
                    path="/features/context-menu"
                    element={
                      <ContextMenuAvailabilityGate>
                        <ContextMenuSettings />
                      </ContextMenuAvailabilityGate>
                    }
                  />
                  <Route
                    path="/features/performance"
                    element={<Performance />}
                  />
                  <Route
                    path="/features/privacy"
                    element={<Privacy />}
                  />
                  <Route
                    path="/features/downloader"
                    element={<Downloader />}
                  />
                  <Route path="/about/browser" element={<About />} />
                  <Route path="/about/updates" element={<Updates />} />
                </Routes>
              </Suspense>
            </main>
          </div>
        </StandardUIProvider>
      </div>
    </SidebarProvider>
  );
}
