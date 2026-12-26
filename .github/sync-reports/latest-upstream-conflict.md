## Upstream Senkronizasyon Çakışması Tespit Edildi

`Floorp-Projects/Floorp` `main` dalı (`5e6f56fb`) ile `main` (`e63d9ff4`) birleştirilirken **29 dosyada** merge çakışması oluştu.

- **Güvenlik Önlemi:** `main` dalına dokunulmadı ve yayın otomatik olarak durduruldu.
- **Çalışma Akışı Koşusu:** https://github.com/vedatguldu/g-browser/actions/runs/51894118594

### Çakışan Dosyalar (29)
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
- `tools/src/colocated_test_runner.test.ts`
- `tools/src/colocated_test_runner.ts`

### Öne Çıkan Upstream Değişiklikleri
- `5e6f56fb Allow offline QA review of bounded measurement vocabulary (#3441)`
- `7f38e075 Report recovered browser tests and hosted runner delays (#3426)`
- `33cd592c Resume signed PR QA after integration and recover unallocated Intel jobs (#3423)`
- `dfc0e953 Stabilize settings and workspace browser tests using observable state (#3424)`
- `5777e954 Bind signed infrastructure review to the exact six browser fixture patches (#3427)`
- `0d2e7627 Run macOS browser CI on Intel for PRs and retry failed browser files once (#3420)`
- `63ad6095 Scope signed infrastructure review to host runner changes and constrained CI launch edits (#3419)`
- `913b8378 Document how to diagnose a missing Queue Agentic QA result (#3418)`
- `ee12b63a Fix Queue Agentic QA workflow name matching (#3416)`
- `6fc7bd4e Include the queue listener and infrastructure test in signed control-plane QA (#3417)`
- `30eb6dd7 Bound Mira review retries and prefer existing tests for cosmetic CSS (#3414)`
- `ad9b0aa6 Allow Mira to select fixed PR tests and report verified QA warnings (#3413)`
- `29a3208a Bind QA design citations and verify signed infrastructure requirements (#3408)`
- `4438ebbc Reduce Daylight Windows signing to one manual approval (#3405)`
- `84b2df49 Select Daylight device checks by reviewed PR impact and keep browser regressions mandatory (#3390)`
- `a1b06883 Approve Daylight SignPath requests through an Environment-gated REST API job (#3404)`
- `ecb0282e Compile PR execution order and interaction scope from audited cases (#3399)`
- `c031ad4f Verify PR coverage and bind Agentic QA results to the main merge queue (#3396)`
- `ce510ca0 Automate Daylight builds, signing requests and verified fortnightly prereleases (#3385)`
- `1b5d931c Measure native PWA selection before Copy in the protected guest runner (#3392)`
- `042b92dd Run all required main checks on GitHub merge groups (#3391)`
- `cffae654 Verify the first panel document and restored panes, and guide device assessment length (#3389)`
- `6df16ca9 Ground visual review in frame geometry and the measured capture stage (#3388)`
- `cdb44139 Cover disabled and re-enabled panel persistence on all five Stable targets (#3383)`
- `29abf183 Schedule reviewed Daylight prereleases at least fourteen days apart (#3373)`
