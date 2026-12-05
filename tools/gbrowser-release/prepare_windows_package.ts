// SPDX-License-Identifier: MPL-2.0

import * as path from "@std/path";
import { copySync } from "@std/fs/copy";
import { BIN_DIR, PROJECT_ROOT } from "../src/defines.ts";
import * as Builder from "../src/builder.ts";
import * as CustomAppIcons from "../src/custom_app_icons.ts";
import * as Injector from "../src/injector.ts";
import * as Patcher from "../src/patcher.ts";
import * as Pref from "../../static/gecko/pref/pref.ts";
import * as Symlinker from "../src/symlinker.ts";
import * as Update from "../src/update.ts";
import { exists, Logger, safeRemove } from "../src/utils.ts";

const logger = new Logger("prepare-windows-package");

async function main(): Promise<void> {
  if (!exists(BIN_DIR)) {
    throw new Error(
      `Locked runtime not found at ${BIN_DIR}. Run 'deno run -A tools/runtime-lock/runtime_lock_cli.ts install-native' first.`,
    );
  }

  logger.info("Applying runtime icons, patches, prefs, and symlinks...");
  CustomAppIcons.run();
  Patcher.run("apply");
  Pref.run();
  Symlinker.run();

  logger.info("Building production frontend bundles...");
  const buildid2 = Update.generateUuidV7();
  await Builder.run("production", buildid2);

  logger.info("Generating production noraneko.manifest and injecting XHTML...");
  const distDir = path.join(PROJECT_ROOT, "_dist");
  Injector.createManifest("production", distDir);
  await Injector.injectXhtmlFromTs({
    devPages: false,
    allowBrowserHttpLoader: false,
  });

  const packageDir = path.join(distDir, "package", "floorp");
  logger.info(`Staging runtime binary tree from ${BIN_DIR} to ${packageDir}...`);
  if (exists(packageDir)) {
    safeRemove(packageDir);
  }
  Deno.mkdirSync(path.dirname(packageDir), { recursive: true });
  copySync(BIN_DIR, packageDir, { overwrite: true });

  logger.success("Windows package staging directory prepared cleanly.");
}

if (import.meta.main) {
  await main();
}
