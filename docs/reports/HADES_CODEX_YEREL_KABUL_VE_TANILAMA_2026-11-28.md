# Hades Codex yerel kabulü ve tanılama

## Kapsam

Bu kayıt, 2026-11-28 tarihli kaynak değişikliklerinin Codex proje yapılandırma denetimi ve yerel Hades workspace policy kabulü üzerindeki etkisini açıklar. Kontroller salt okunur yerel kaynak ve yapılandırma denetimleridir.

## Uygulama davranışı

- Codex proje yapılandırma üreticisinin mevcut taşınabilir `node` komutu, proje köküne göre göreli MCP giriş yolu ve eşdeğer mutlak yolları tanıma davranışı korunur. Bu değişiklik, mevcut `required` tercihini yönetilen ayar planına ekleyerek açık startup seçimlerini destekler.
- Yapılandırıcı, mevcut `required` değerini korur. `--write --optional-hades` ve `--write --require-hades` açıkça seçilen başlangıç davranışını ayarlar; varsayılan `--write` mevcut Boolean değeri muhafaza eder.
- Rapor, Hades başlangıç zorunluluğunu `hadesRequiredAtStartup` alanında gösterir.
- `node scripts/codex-diagnostics.js --workspace-policy` seçeneği, proje yapılandırma denetimi hazır olduğunda etkin kişisel policy veya proje override'ı üzerinden workspace kabulünü sınar. Sonuç `runtime.workspacePolicy` içinde `accepted`, `project_configuration_needs_update`, `workspace_denied`, `workspace_outside_allowed_roots`, `workspace_missing`, `policy_not_found` veya uygun hata sınıfı olarak verilir. Policy kaynağı yalnız `project_override` ya da `user_default` şeklinde raporlanır.
- Workspace deny/allow/missing hataları kod alanı taşır. Hades sunucusu, güvenilen workspace çözümlemesini runtime dizinlerini oluşturmadan önce yapar.
- Bu tanılama user-global Codex ayarını okumaz, Desktop Hades sürecinin yüklediği kaynak revizyonunu veya etkin config'i atteste etmez, provider inference başlatmaz ve Vault'a erişmez.

## Yerel gözlem

İlk yerel checkout'ta `node scripts/configure-codex-project.js --check` sonucu `ok=true`, `status=ready` ve `projectMcpReady=true` verdi. Dokuz yönetilen Hades alanı eşleşmişti; Hades başlangıç zorunluluğu `false` idi. `node scripts/codex-diagnostics.js --workspace-policy`, `accepted` / `user_default` döndürdü. Bu checkout'un kanonik kök hash'i `dc3d26eb65bfc4ef48a71103bfb33d44b73e7a1873139d2c6d7917b97248e68b` idi.

Push için GitHub `main` tabanı ile yerel tarihçenin ortak atası bulunmadığından özellikler güncel GitHub `main` tabanlı dalda ayrıca uzlaştırıldı. Bu tabandaki taşınabilir `.codex/config.toml` şablonunda `cwd` alanı yoktur. Güncel `node scripts/configure-codex-project.js --check` yalnız `cwd=add` bildirerek `needs_update` döndürdü; hiçbir dosya yazmadı ve `hadesRequiredAtStartup=true` değerini korudu. Buna bağlı `node scripts/codex-diagnostics.js --workspace-policy` sonucu `project_configuration_needs_update` oldu. Bu nedenle mevcut branch için workspace kabulü henüz sağlanmış değildir.

Tanı çıktısı `desktopHades=not_observed`, `activeRuntimeConfiguration=not_attested`, `restart=operator_managed` ve `syntheticStdioE2e=not_run` değerlerini verir. Yerel hash/policy gözlemi çalışan Desktop Hades oturumunun kaynak revizyonunu doğrulamaz.

## Değişen dosyalar

- `scripts/codex-project-config.js`: taşınabilir yol karşılaştırması, başlangıç zorunluluğunu koruma ve raporlama.
- `scripts/configure-codex-project.js`: açık optional/required başlangıç seçenekleri.
- `scripts/codex-diagnostics.js`: workspace policy kabul kontrolü ve rapor alanı.
- `subagent-bridge/src/config.js`: workspace policy hatalarına kararlı kodlar.
- `subagent-bridge/src/server.js`: workspace kabulü öncesi runtime dizini oluşturmama sıralaması.
- Bu rapor ve `docs/plans/DURUM_INDEKSI.md`: davranış ve kanıt kaydı.
- GitHub `main` tabanındaki `.codex/config.toml` taşınabilir şablonu korunmuştur; bu checkout için eksik `cwd` alanı yazılmamıştır.

## Doğrulama

- Codex tanılama/yapılandırma hedefli suite'leri: 23/23 geçti.
- `npm test`: exit 0; 1.268 test geçti, 5 Windows koşullu test atlandı, 0 başarısızlık. Ayrı performans arama testi geçti.
- `npm run verify`: exit 0.
- `npm run verify:ci`: exit 0.
- `node scripts/configure-codex-project.js --check`: `needs_update`; tek fark eksik `cwd`, yazım yapılmadı.
- `node scripts/codex-diagnostics.js --workspace-policy`: `project_configuration_needs_update`; bu nedenle bu branch'in canlı workspace kabul durumu hazır değildir.
- `git diff --check`: commit öncesi kontrol edildi.

Canlı Desktop/Hades yeniden başlatması veya provider/model görevi çalıştırılmadı.
