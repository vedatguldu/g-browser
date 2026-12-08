// SPDX-License-Identifier: MPL-2.0
// @colocated-env browser

import {
  assertEquals,
  runTests,
  type TestCase,
} from "../../chrome/test/utils/test_harness.ts";
import {
  compareVersions,
  createInitialUpdateState,
  formatUpdateBytes,
  getUpdateType,
  isTrustedUpdateUrl,
  parseGitHubReleasePayload,
  parseSha256Sums,
  parseVersion,
} from "./update-utils.ts";

function testParseVersion(): void {
  assertEquals(
    JSON.stringify(parseVersion("12.21.6")),
    JSON.stringify({ major: 12, minor: 21, patch: 6 }),
    "parses standard SemVer",
  );
  assertEquals(
    JSON.stringify(parseVersion("v12.21.5")),
    JSON.stringify({ major: 12, minor: 21, patch: 5 }),
    "strips leading v",
  );
  assertEquals(
    JSON.stringify(parseVersion("12.22")),
    JSON.stringify({ major: 12, minor: 22, patch: 0 }),
    "defaults missing patch to 0",
  );
  assertEquals(parseVersion(""), null, "empty string returns null");
  assertEquals(parseVersion("invalid"), null, "invalid string returns null");
}

function testCompareVersionsAndUpdateType(): void {
  assertEquals(compareVersions("12.21.5", "12.21.6"), 1, "patch upgrade");
  assertEquals(compareVersions("12.21.5", "12.22.0"), 1, "minor upgrade");
  assertEquals(compareVersions("12.21.5", "13.0.0"), 1, "major upgrade");
  assertEquals(compareVersions("12.21.5", "12.21.5"), 0, "equal version");
  assertEquals(compareVersions("12.21.6", "12.21.5"), -1, "downgrade");

  assertEquals(getUpdateType("12.21.5", "12.21.6"), "patch", "patch type");
  assertEquals(getUpdateType("12.21.5", "12.22.0"), "minor", "minor type");
  assertEquals(getUpdateType("12.21.5", "13.0.0"), "major", "major type");
  assertEquals(getUpdateType("12.21.5", "12.21.5"), null, "same version null");
  assertEquals(getUpdateType("12.21.6", "12.21.5"), null, "downgrade null");
}

function testTrustedUpdateUrl(): void {
  assertEquals(
    isTrustedUpdateUrl(
      "https://github.com/vedatguldu/g-browser/releases/download/v12.21.6/G-Browser-Setup-x64.exe",
    ),
    true,
    "official GitHub release asset allowed",
  );
  assertEquals(
    isTrustedUpdateUrl(
      "https://api.github.com/repos/vedatguldu/g-browser/releases/latest",
    ),
    true,
    "official GitHub API endpoint allowed",
  );
  assertEquals(
    isTrustedUpdateUrl(
      "https://objects.githubusercontent.com/github-production-release-asset-2e65be/12345",
    ),
    true,
    "GitHub CDN redirect allowed",
  );
  assertEquals(
    isTrustedUpdateUrl(
      "http://github.com/vedatguldu/g-browser/releases/download/v12.21.6/G-Browser-Setup-x64.exe",
    ),
    false,
    "insecure HTTP rejected",
  );
  assertEquals(
    isTrustedUpdateUrl(
      "https://github.com/other-user/evil/releases/download/v12.21.6/G-Browser-Setup-x64.exe",
    ),
    false,
    "third-party GitHub repo rejected",
  );
  assertEquals(
    isTrustedUpdateUrl("https://evil.example.com/setup.exe"),
    false,
    "untrusted domain rejected",
  );
}

function testParseGitHubReleasePayload(): void {
  const validPayload = {
    tag_name: "v12.21.6",
    name: "G-Browser v12.21.6 (Windows x64)",
    draft: false,
    prerelease: false,
    target_commitish: "main",
    html_url: "https://github.com/vedatguldu/g-browser/releases/tag/v12.21.6",
    published_at: "2026-12-08T11:00:00Z",
    assets: [
      {
        name: "g-browser-sbom.cdx.json",
        size: 190000,
        browser_download_url:
          "https://github.com/vedatguldu/g-browser/releases/download/v12.21.6/g-browser-sbom.cdx.json",
      },
      {
        name: "G-Browser-Setup-x64.exe",
        size: 179788288,
        browser_download_url:
          "https://github.com/vedatguldu/g-browser/releases/download/v12.21.6/G-Browser-Setup-x64.exe",
      },
      {
        name: "SHA256SUMS.txt",
        size: 181,
        browser_download_url:
          "https://github.com/vedatguldu/g-browser/releases/download/v12.21.6/SHA256SUMS.txt",
      },
    ],
  };

  const parsed = parseGitHubReleasePayload(validPayload);
  assertEquals(parsed?.version, "12.21.6", "version extracted");
  assertEquals(
    parsed?.installerName,
    "G-Browser-Setup-x64.exe",
    "installer name extracted",
  );
  assertEquals(parsed?.installerSize, 179788288, "installer size extracted");
  assertEquals(
    parsed?.installerUrl,
    "https://github.com/vedatguldu/g-browser/releases/download/v12.21.6/G-Browser-Setup-x64.exe",
    "installer URL extracted",
  );
  assertEquals(
    parsed?.sha256Url,
    "https://github.com/vedatguldu/g-browser/releases/download/v12.21.6/SHA256SUMS.txt",
    "SHA256SUMS URL extracted",
  );

  assertEquals(
    parseGitHubReleasePayload({ ...validPayload, draft: true }),
    null,
    "draft release rejected",
  );
  assertEquals(
    parseGitHubReleasePayload({ ...validPayload, prerelease: true }),
    null,
    "prerelease rejected",
  );

  const untrustedAsset = parseGitHubReleasePayload({
    ...validPayload,
    assets: [
      {
        name: "G-Browser-Setup-x64.exe",
        size: 1000,
        browser_download_url: "https://evil.example.com/G-Browser-Setup-x64.exe",
      },
    ],
  });
  assertEquals(
    untrustedAsset?.installerUrl,
    null,
    "untrusted asset host stripped",
  );
}

function testParseSha256Sums(): void {
  const hash =
    "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
  const text = `${hash.toUpperCase()}  G-Browser-Setup-x64.exe\n`;
  assertEquals(
    parseSha256Sums(text, "G-Browser-Setup-x64.exe"),
    hash,
    "matches uppercase hash and normalizes to lowercase",
  );
  assertEquals(
    parseSha256Sums(
      `${hash} *./G-Browser-Setup-x64.exe`,
      "g-browser-setup-x64.exe",
    ),
    hash,
    "matches binary prefix and relative path",
  );
  assertEquals(
    parseSha256Sums(text, "other.exe"),
    null,
    "returns null when file is absent",
  );
  assertEquals(
    parseSha256Sums(
      "not-a-valid-hash  G-Browser-Setup-x64.exe",
      "G-Browser-Setup-x64.exe",
    ),
    null,
    "rejects non-64-hex hash",
  );
}

function testFormatBytesAndInitialState(): void {
  assertEquals(formatUpdateBytes(0), "0 B", "0 bytes");
  assertEquals(formatUpdateBytes(512), "512 B", "sub-KB");
  assertEquals(formatUpdateBytes(1536), "1.5 KB", "KB");
  assertEquals(formatUpdateBytes(45 * 1024 * 1024), "45.0 MB", "MB");

  const init = createInitialUpdateState("12.21.6", {
    canAutoInstall: true,
    autoCheck: true,
    autoDownload: true,
  });
  assertEquals(init.phase, "idle", "initial phase idle");
  assertEquals(init.currentVersion, "12.21.6", "initial version");
  assertEquals(init.canAutoInstall, true, "canAutoInstall preserved");
}

const tests: TestCase[] = [
  { name: "parseVersion handles SemVer strings", fn: testParseVersion },
  {
    name: "compareVersions and getUpdateType detect upgrades only",
    fn: testCompareVersionsAndUpdateType,
  },
  {
    name: "isTrustedUpdateUrl enforces HTTPS GitHub release origins",
    fn: testTrustedUpdateUrl,
  },
  {
    name: "parseGitHubReleasePayload validates release and assets",
    fn: testParseGitHubReleasePayload,
  },
  {
    name: "parseSha256Sums parses 64-hex SHA-256 digests",
    fn: testParseSha256Sums,
  },
  {
    name: "formatUpdateBytes and createInitialUpdateState work cleanly",
    fn: testFormatBytesAndInitialState,
  },
];

export async function runAllTests(): Promise<void> {
  await runTests("update-utils.test.ts", tests);
}
