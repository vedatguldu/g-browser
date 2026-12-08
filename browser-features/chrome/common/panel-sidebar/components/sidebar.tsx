/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { render } from "@nora/solid-xul";
import style from "./style.css?inline";
import { SidebarHeader } from "./sidebar-header";
import { SidebarSelectbox } from "./sidebar-selectbox";
import { SidebarSplitter } from "./sidebar-splitter";
import {
  createEffect,
  createRoot,
  getOwner,
  on,
  onCleanup,
  runWithOwner,
  Show,
} from "solid-js";
import {
  isFloating,
  isPanelSidebarEnabled,
  isPanelSidebarOverlay,
  isPanelSidebarVisible,
  panelSidebarConfig,
  selectedPanelId,
} from "../data/data";
import { FloatingSplitter } from "./floating-splitter";
import { OverlaySplitter } from "./overlay-splitter";
import { BrowserBox } from "./browser-box";
import type { CPanelSidebar } from "./panel-sidebar";
import { getPanelMountTargets } from "./mount-target.ts";

export class PanelSidebarElem {
  ctx: CPanelSidebar;
  private readonly sidebarReady: Promise<void>;
  private sidebarMounted = false;

  private get documentElement() {
    return document?.documentElement as unknown as XULElement;
  }

  constructor(ctx: CPanelSidebar) {
    this.ctx = ctx;
    // Wait for the sidebar controller to be initialized
    // This is a workaround to avoid Extension Sidebar Panels not being loaded
    const owner = getOwner();
    const startup = new AbortController();
    if (owner) {
      onCleanup(() => {
        startup.abort();
        this.sidebarMounted = false;
      });
    }
    const SidebarController = (globalThis as unknown as {
      SidebarController: { promiseInitialized: Promise<void> };
    }).SidebarController;
    this.sidebarReady = getPanelMountTargets(
      document,
      SidebarController.promiseInitialized,
      window,
      startup.signal,
    ).then((targets) => {
      // Disposal can also happen after readiness resolves but before this
      // continuation runs. Never render into an owner that has been disposed.
      if (!targets || window.closed || startup.signal.aborted) return;
      const { parent, before } = targets;
      const exec = () => {
        render(() => this.sidebar(), parent, {
          marker: before as unknown as XULElement,
        });
        this.sidebarMounted = true;
      };
      if (owner) runWithOwner(owner, exec);
      else createRoot(exec);
    }).catch((error: unknown) => {
      if (!window.closed && !startup.signal.aborted) {
        console.error("[PanelSidebar] Failed to mount:", error);
      }
    });

    render(() => this.style(), document?.head);

    const execEffect = () =>
      createEffect(() => {
        if (!isPanelSidebarVisible()) {
          this.documentElement?.style.setProperty(
            "--panel-sidebar-display",
            "none",
          );
        } else {
          this.documentElement?.style.setProperty(
            "--panel-sidebar-display",
            "flex",
          );
          const announcer = document?.getElementById("floorp-a11y-live-announcer");
          if (announcer) {
            announcer.textContent = "";
            setTimeout(() => {
              announcer.textContent =
                "Panel opened. Press F6 or Ctrl+Alt+W to return to browser tabs.";
            }, 50);
          }
        }
      });
    if (owner) runWithOwner(owner, execEffect);
    else createRoot(execEffect);

    // WCAG 2.1.2: Panel Sidebar keyboard trap escape handler
    const handlePanelKeyboardEscape = (e: KeyboardEvent) => {
      if (!isPanelSidebarVisible()) return;

      const panelBox = document?.getElementById("panel-sidebar-box");
      if (!panelBox) return;

      const activeEl = document?.activeElement;
      const isInsidePanel =
        panelBox.contains(activeEl) ||
        activeEl?.closest?.("#panel-sidebar-box") != null;

      const isEscapeKey =
        e.code === "F6" ||
        ((e.ctrlKey || e.metaKey) && e.altKey && e.code === "KeyW");

      if (isEscapeKey && isInsidePanel) {
        e.preventDefault();
        e.stopPropagation();
        const gBrowser = (globalThis as unknown as {
          gBrowser?: {
            selectedBrowser?: { focus?: () => void };
            tabContainer?: { focus?: () => void };
          };
        }).gBrowser;
        if (gBrowser?.selectedBrowser?.focus) {
          gBrowser.selectedBrowser.focus();
        } else if (gBrowser?.tabContainer?.focus) {
          gBrowser.tabContainer.focus();
        }
      }
    };

    globalThis.addEventListener("keydown", handlePanelKeyboardEscape, true);
    const cleanupEscape = () => {
      globalThis.removeEventListener("keydown", handlePanelKeyboardEscape, true);
      globalThis.removeEventListener("unload", cleanupEscape);
    };
    globalThis.addEventListener("unload", cleanupEscape, { once: true });
    if (owner) {
      onCleanup(cleanupEscape);
    }

    const execEnabledEffect = () => {
      createEffect(
        on(isPanelSidebarEnabled, (enabled, wasEnabled) => {
          if (!enabled || wasEnabled !== false) return;
          void this.restoreSelectedPanel();
        }),
      );
    };
    if (owner) runWithOwner(owner, execEnabledEffect);
    else createRoot(execEnabledEffect);

    this.setVerticalTabBgColor();
    const onVerticalTabsPrefChange = () => {
      this.setVerticalTabBgColor();
    };
    Services.prefs.addObserver(
      "sidebar.verticalTabs",
      onVerticalTabsPrefChange,
    );
    let verticalTabsObserverRemoved = false;
    const removeVerticalTabsObserver = () => {
      if (verticalTabsObserverRemoved) return;
      verticalTabsObserverRemoved = true;
      try {
        Services.prefs.removeObserver(
          "sidebar.verticalTabs",
          onVerticalTabsPrefChange,
        );
      } catch (error) {
        console.debug("[PanelSidebar] verticalTabs observer already removed:", error);
      }
      globalThis.removeEventListener?.("unload", removeVerticalTabsObserver);
    };
    globalThis.addEventListener?.("unload", removeVerticalTabsObserver, {
      once: true,
    });
    if (owner) {
      onCleanup(removeVerticalTabsObserver);
    }
  }

  private async restoreSelectedPanel() {
    await this.sidebarReady;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve())
    );
    if (!this.sidebarMounted || !isPanelSidebarEnabled()) return;
    const panel = this.ctx.getPanelData(selectedPanelId() ?? "");
    if (!panel) return;
    this.ctx.setSidebarWidth(panel);
    this.ctx.showPanel(panel);
  }

  private setVerticalTabBgColor() {
    const newValue = Services.prefs.getBoolPref("sidebar.verticalTabs");
    // Gecko 152 (Project Nova) renamed --toolbox-bgcolor -> --toolbox-background-color
    // and --toolbar-bgcolor -> --toolbar-background-color.
    //
    // FALLBACK ORDERING MATTERS: on Gecko 152 the legacy --toolbar-bgcolor and
    // the new --toolbar-background-color are NOT guaranteed to hold the same
    // value (e.g. default-theme dark: --toolbar-bgcolor = #171717 but
    // --toolbar-background-color = rgb(43,42,51)). Firefox 152 still paints the
    // selected .tab-background from --toolbar-bgcolor, and Lepton's
    // color_like_toolbar unsets --tab-selected-bgcolor so the tab resolves to
    // --toolbar-bgcolor. The panel-sidebar / status bar must track the SAME
    // token as the selected tab, so the legacy names are preferred and the new
    // 152 names are kept only as a final fallback.
    this.documentElement?.style.setProperty(
      "--panel-sidebar-background-color",
      newValue
        ? "var(--toolbox-bgcolor, var(--toolbox-background-color, var(--toolbar-bgcolor, var(--toolbar-background-color))))"
        : "var(--toolbar-bgcolor, var(--toolbar-background-color))",
    );
  }

  private style() {
    return <style>{style}</style>;
  }

  private sidebar() {
    return (
      <Show when={isPanelSidebarEnabled()}>
        <xul:vbox
          id="panel-sidebar-box"
          class="chromeclass-extrachrome chromeclass-directories instant customization-target"
          data-floating={isFloating().toString()}
          data-overlay={isPanelSidebarOverlay().toString()}
          data-overlay-position={panelSidebarConfig().position_start
            ? "right"
            : "left"}
          popover="manual"
        >
          <SidebarHeader ctx={this.ctx} />
          <BrowserBox />
          <Show when={isFloating()}>
            <FloatingSplitter />
          </Show>
          <Show when={isPanelSidebarOverlay()}>
            <OverlaySplitter
              onResizeEnd={() => this.ctx.saveCurrentSidebarWidth()}
            />
          </Show>
        </xul:vbox>
        <Show when={!isFloating() && !isPanelSidebarOverlay()}>
          <SidebarSplitter
            onResizeEnd={() => this.ctx.saveCurrentSidebarWidth()}
          />
        </Show>
        <SidebarSelectbox ctx={this.ctx} />
      </Show>
    );
  }
}
