## Upstream Senkronizasyon Çakışması Tespit Edildi

`Floorp-Projects/Floorp` `main` dalı (`2a9e46d4`) ile `main` (`e63d9ff4`) birleştirilirken **28 dosyada** merge çakışması oluştu.

- **Güvenlik Önlemi:** `main` dalına dokunulmadı ve yayın otomatik olarak durduruldu.
- **Çalışma Akışı Koşusu:** https://github.com/vedatguldu/g-browser/actions/runs/50441041352

### Çakışan Dosyalar (28)
- `.github/workflows/colocated_runner_test.yml`
- `README.md`
- `browser-features/chrome/common/panel-sidebar/components/sidebar.tsx`
- `browser-features/chrome/common/pwa/iconProcesser.ts`
- `browser-features/chrome/common/undo-closed-tab/index.ts`
- `browser-features/chrome/static/downloadbar/downloadbar-manager.tsx`
- `browser-features/modules/modules/NoranekoStartup.sys.mts`
- `browser-features/modules/modules/NoranekoUpdateChecker.sys.mts`
- `browser-features/pages-modal-child/src/App.tsx`
- `browser-features/pages-modal-child/src/components/WorkspaceIconPickerField.tsx`
- `docs/development/architecture-overview.mdx`
- `docs/development/directories/bridge.mdx`
- `docs/development/directories/browser-features/chrome/overview.mdx`
- `docs/development/directories/browser-features/chrome/static.mdx`
- `docs/development/directories/browser-features/modules/browser-glue.mdx`
- `docs/development/directories/browser-features/modules/overview.mdx`
- `docs/development/directories/browser-features/overview.mdx`
- `docs/development/directories/browser-features/pages-settings/build.mdx`
- `docs/development/directories/browser-features/pages-settings/overview.mdx`
- `docs/development/directories/browser-features/pages-settings/routing.mdx`
- `docs/development/directories/tools-and-ci.mdx`
- `docs/development/features/browser-features/overview.mdx`
- `docs/development/reference/ci-test-reference.mdx`
- `docs/development/reference/command-reference.mdx`
- `docs/development/reference/source-inventory.mdx`
- `i18n/config.ts`
- `package.json`
- `tools/src/colocated_test_runner.ts`

### Öne Çıkan Upstream Değişiklikleri
- `c7bd0cee Keep transient startup changes inside the original readiness deadline`
- `fd7ea9e6 Isolate the existing address fixture from Windows taskbar registration`
- `98c787c5 Isolate the Windows guest cursor between PWA cases and distinguish unconfirmed prompts`
- `6cd1a8bb Bind archive history flush to a live unchanged tab and identify failed restore stages`
- `6eba135c Keep the guest pointer steady through Windows pin dismissal and classify stalled renames`
- `019e9378 Wait for the exact live app URL and distinguish missing startup documents without logging page data`
- `a5cdb354 Pin verified Daylight signing runs for full MAR assembly (#3368)`
- `667baaa8 Distinguish the Windows resize border from the native PWA toolbar drag region`
- `9c3d891d Bind the active Web App document before pasting the copied address`
- `a13c3052 Use the focused address edit popup for Copy and isolate redacted driver failures`
- `6a839c8a Drive held and double clicks through guest desktops and verify Stable PWA plan coverage`
- `4905ba7d Measure the CSS values driving Gecko chrome drag regions and require native movement`
- `c9e81535 Identify each failed PWA address invariant without recording page values`
- `68bbed75 Exercise the real tracked PWA entry in the trial plan with git available on Windows`
- `38648d0e Register the required browser case for both launches and restore full inventory coverage`
- `832995cb Select native PR checks by impact and require full macOS browser integration (#3359)`
- `8f0a6f7d Support isolated Web App address interaction checks before and after restart (#2825)`
- `8266e461 Design PR-specific browser tests and verify autonomous QA without human sign-off (#3363)`
- `18bac4e7 Pin Daylight product inputs to reviewed Actions artifacts (#3364)`
- `d98feccf Fix reported behavior in 1 module(s) (#2825)`
- `e6bf5078 Validate the reserved timestamp and use a live nonempty loopback tab`
- `daebc216 Exercise service disposal while a backup history flush is held`
- `ed4ad7fd Map both controlled shutdown regressions to the tracked backup case`
- `d5ef5db1 Specify both Stable session hashes and reject a substituted pre-launch digest`
- `b05a0bf2 Keep fixed navigation delivery diagnostics on Marionette timeouts`
