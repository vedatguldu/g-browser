## Upstream Senkronizasyon Çakışması Tespit Edildi

`Floorp-Projects/Floorp` `main` dalı (`f1a93415`) ile `main` (`e63d9ff4`) birleştirilirken **16 dosyada** merge çakışması oluştu.

- **Güvenlik Önlemi:** `main` dalına dokunulmadı ve yayın otomatik olarak durduruldu.
- **Çalışma Akışı Koşusu:** https://github.com/vedatguldu/g-browser/actions/runs/48928673445

### Çakışan Dosyalar (16)
- `README.md`
- `browser-features/modules/modules/NoranekoUpdateChecker.sys.mts`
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
- `docs/development/reference/command-reference.mdx`
- `docs/development/reference/source-inventory.mdx`

### Öne Çıkan Upstream Değişiklikleri
- `f1a93415 Credit is*hosting as an infrastructure sponsor (#3272)`
- `caf2aba2 docs: clarify feature discovery and link catalogs`
- `199a08ec docs: consolidate Floorp development guides`
- `f5e6b06e fix(ci): drop retired bootstrap check and regenerate documentation`
- `1af755c8 chore: remove FDH and legacy QA workflows`
- `528502f6 fix(windows): address custom icon migration and shortcut review findings`
- `60dc525f fix(windows): guard icon coverage reconciliation on shortcut snapshots`
- `3f7ab479 fix(windows): fail closed on malformed shortcut ownership evidence`
- `d59c5f4d fix(windows): harden icon writes and cross-process state locking`
- `88b988a4 fix(windows): harden shell-link parsing and write convergence`
- `4aba1fee test(windows): rebase custom icon tests on the pinned runtime`
- `563596e9 fix(windows): let explicit icon choices replace edited shortcuts`
- `1ee76cc8 fix(windows): preserve foreign shortcut icons during repair`
- `85124936 fix(windows): distinguish legacy Floorp shortcut icons`
- `fb2329b1 fix(windows): coordinate cross-process shortcut write state`
- `c4d30d12 fix(windows): serialize shortcut write outcome epochs`
- `1937015d fix(windows): preserve user shortcut icon customizations`
- `0c735239 fix(windows): repair shortcut icon state coverage`
- `43ca1863 fix(windows): harden shortcut icon write recovery`
- `33fc2e99 fix(windows): keep shortcut icon state outside profiles`
- `f6c1fcbc fix(windows): preserve default selection across shortcut recovery`
- `b3bc4025 fix(windows): persist explicit icons after preparation`
- `3fda5cd7 fix(windows): avoid no-op taskbar icon side effects`
- `36422db6 fix(windows): recover from icon preparation failures`
- `e1a1ee70 fix(windows): keep explicit icon writes current across restart`
