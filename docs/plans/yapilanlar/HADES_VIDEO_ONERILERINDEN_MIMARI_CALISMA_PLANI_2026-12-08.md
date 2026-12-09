# Hades'te Tekrarlanan Kod İşleri ve Projeler Arası Hafıza Mimarisi

Uygulama durumu (2026-12-09): Bu plandaki delegasyon protokolü, workspace-hash kapsamlı MCP hafızası, shared allowlist kapısı, eski Vault için salt-okunur legacy scope, exact workspace hook doğrulaması, testler ve dokümantasyon checkout'a uygulandı. Doğrulama: `npm test` 1.275 geçti, 5 Windows koşullu test atlandı, 0 başarısız; 5.000 not performans testi geçti. `npm run verify`, `npm run verify:ci`, `npm run smoke` ve `git diff --check` geçti. MCP smoke kaynakları ve workspace kimliği geçerli döndü. İlk uygulama aşamasında repo policy/runtime config, kişisel config, mevcut Vault ve Hades süreci değiştirilmedi. Shared varsayılan kapalı, shared/hook/legacy hash listeleri boş kalır. 2026-12-09 yeniden başlatma sonrası canlı `resources/list` ve iki resource okumasında process/trusted-workspace hash'leri beklenen checkout hash'iyle eşleşti; rules resource `comparison: match` verdi. Canlı tool şeması yeni scope alanlarını içeriyor. Salt-okunur `check_persistent_memory({scope:"project"})`, `scopeId` ve `workspaceHash` değerlerini bu checkout hash'ine bağladı; scope boş ve henüz başlatılmamış (`initialized:false`, `readable:false`, `writable:false`). Salt-okunur arama sıfır kayıt döndürdü ve scope oluşturmadı. Canlı workspace kimliği kabulü geçti; proje hafızası boş olduğundan henüz kullanılabilir/yazılabilir değil. Önceki salt-okunur kod/doküman inceleme NO-GO kararı yalnız ölçtüğü iş yüküne aittir.

Takip durumu (2026-12-09): Hafıza kullanımı Codex'te manuel olarak sınırlandı; global Codex `UserPromptSubmit` hafıza hook'u yedeklenip kaldırıldı ve workspace hook hash allowlist'i boş bırakıldı. M2 etiketleme pilotunun 794 runtime kaydı temizlendi; diğer metrik kayıtları ve Vault notları korundu. Beş M2 skill'i proje ve kişisel bridge allowlist'lerinden kaldırıldı. Bu değişiklikler otomatik retrieval'ı kapatır; kullanıcı açıkça istediğinde proje scope'una kaydetme ve doğrulama sonrası yayımlama akışı korunur.

## Mimari karar

### Tekrarlanan yazılım işleri

- Codex ana orkestratör olarak kalır: hedefi ve kabul ölçütlerini belirler, işleri sınırlar, sonuçları birleştirir ve test/doğrulama kararını verir.
- Alt ajanlara yalnızca birbirinden bağımsız, dosya veya sorumluluk alanı çakışmayan işler ayrılır. Ortak tasarım kararları, sıralı bağımlılıklar ve birden fazla ajanın aynı dosyayı değiştireceği işler önce ana orkestratörde çözülür.
- Hades'in mevcut task profile ve batch düzeni kullanılır; yeni genel agent framework'ü, serbest swarm veya ajanların birbirini yönetmesi eklenmez.
- Salt-okunur işlerde bağımsız alt görevler uygun olduğunda paralel yürütülebilir. Kod düzenlemede mevcut izole worktree, sahiplik, DAG, tam diff önizlemesi ve ayrı entegrasyon onayı korunur. Ana orkestratör sonuçları entegre etmeden önce uygun proje doğrulamasını çalıştırır.
- Batch ve edit özellikleri bu checkout'un `config/policy.json` dosyasında varsayılan olarak kapalıdır. Bu plan onları açmaz; canlı kullanıcı alışkanlığı, task profile çağrısı veya bu belge runtime yetkisi değildir.
- Önceki 2026-10-05 NO-GO kararı üç-worker ile tek-worker salt-okunur kod/doküman inceleme karşılaştırmasına aittir. Kod geliştirme işlerinde fan-out faydası henüz kanıtlanmış değildir, fakat bu karar yeni bir iş sınıfına otomatik olarak taşınmaz.

### Projeler arası hafıza

- Her proje kendi yerel hafızasını kullanır; arama, okuma, taslak, yayın ve hook enjeksiyonu varsayılan olarak o projeyle sınırlı olur.
- Projeler arası kullanılacak notlar ayrı bir paylaşılan kapsamda tutulur. Bir proje notu kendiliğinden ortak hafızaya yükselmez; kullanıcı veya tanımlı onay kapısı belirli notu, içeriğini/hash'ini ve hedef kapsamı seçer.
- Ortak notları arama/okuma da örtük olmaz. Oturum açıkça ortak kapsamı seçmedikçe ortak hafıza bağlama eklenmez.
- İlk aşamada otomatik hook enjeksiyonu yalnız proje-yerel notlarda kalır. Ortak notlar sadece açık, kullanıcı kontrollü arama/okuma ile tüketilir.
- Eski ortak Vault otomatik bölünmez, kopyalanmaz veya projelere yeniden etiketlenmez. Cohort adı, çalışma dizini ya da agent prompt'u tek başına proje kimliği ve erişim yetkisi sayılmaz.

## Karara bağlanan uygulama varsayılanları

- **Proje kimliği:** MCP sunucusunun başlangıcında `resolveTrustedWorkspace` ile doğrulanıp kanonikleştirilen tam workspace/worktree kökü. Kökün SHA-256 özeti scope anahtarıdır; alt dizin, repo adı, branch, cohort veya sonradan gelen tool parametresi kimlik yerine geçmez. Farklı worktree'ler varsayılan olarak ayrı yerel scope alır.
- **Yerel depolama:** `getPersonalBridgeLayout().state` altındaki `memory-scopes/projects/<workspace-sha256>` dizini. Kişisel runtime verisidir; repo içine, proje workspace'ine veya loglara yazılmaz. Klasör/symlink doğrulaması scope çözümünden önce yapılır.
- **Paylaşılan depolama:** aynı kişisel state kökündeki `memory-scopes/shared`. Tek shared scope kullanılır; alt grup/rol sistemi bu planın dışında kalır.
- **Varsayılan yetki:** `shared.enabled=false`, `shared.allowedWorkspaceHashes=[]`. Boş allowlist nedeniyle herhangi bir workspace shared scope okuyamaz veya yazamaz. Shared kullanım ancak kişisel config'te açıkça etkinleştirilip exact workspace hash'leri eklenince başlar; sürümlü repo config'i varsayılan kapalı kalır.
- **Kişisel config alanları:** `memory.scopeStorageRoot` verilirse mutlak path olmalı ve kişisel state alanında kalmalı; verilmezse `getPersonalBridgeLayout().state/memory-scopes` kullanılır. `memory.shared.enabled` boolean ve `memory.shared.allowedWorkspaceHashes` 64 karakter lowercase SHA-256 dizisidir. `memory.hookWorkspaceHashes` ayrı exact hash listesi olup boş varsayılandır; MCP startup trust hook yetkisini kendiliğinden vermez.
- **Eski Vault:** mevcut `memory.vaultRoot` olduğu yerde ve byte-for-byte korunur; proje scope'una fallback veya migration yapılmaz. Açık `scope: legacy` yalnız kişisel config'teki tek `memory.legacyWorkspaceHash` exact eşleşmesi için salt-okunur erişim sağlar. Kullanıcı belirli kaynak not yolunu ve güncel SHA-256'yı seçince tek-not kopyası proje/shared hedefine yapılabilir; kaynak not değişmez. Toplu taşıma, yeniden etiketleme veya silme bu akışta yoktur.
- **Araç sözleşmesi:** check/search/read/review/analyze/promote araçlarında strict `scope` enum'u bulunur: `project` varsayılan; `shared` ve `legacy` yalnız açık istek ve kişisel config yetkisiyle. `store` yalnız proje scope'unda draft yazar. Kullanıcıdan path veya kök adı alınmaz. Handler'lar startup trusted workspace ve scope resolver'ı kullanır; tek-root `configuration` üzerinden genel Vault erişimi yasaktır.
- **Yazma sözleşmesi:** yeni not önce yalnız yerel `00_Inbox` taslağı olur. Yerelden shared'e aktarım `promote_memory` ile yapılır ve kaynak göreli yolu, beklenen SHA-256, hedef scope `shared` ile `shared.enabled` ve workspace allowlist eşleşmesi zorunludur. Kaynak hash değiştiyse işlem fail-closed reddedilir. Shared'e doğrudan taslak yazma yoktur. Legacy'den seçilmiş bir not, aynı promotion aracıyla hash doğrulamalı kopyalanır ve kaynak korunur.
- **Hook sözleşmesi:** otomatik hook yalnız proje-local scope arar; hiçbir durumda shared/legacy taramaz. Project hook installer trusted workspace'i handler'a sabitler; payload `cwd` canonical köküyle birebir eşleşmeli ve SHA-256 kişisel `memory.hookWorkspaceHashes` listesinde olmalıdır. `cwd` fallback'i ve eşleşmeyen kökte genel Vault'a dönüş yasaktır; doğrulanamayan bağlam boş hook sonucu verir. Cohort yalnız metrik atfı olarak kalır.
- **Güvenlik iddiası:** bu uygulama aynı Hades kullanıcı/host sürecindeki scope karışmasını önler; aynı OS hesabının disk seviyesinde doğrudan erişimine karşı ACL veya sandbox iddiası taşımaz. Hassasiyet gerektiren kurulumlarda OS ACL/sandbox ayrı platform kapısıdır.
- **Model ve worker sınırı:** ana Codex hedefi, kabul ölçütünü, model seçimini, entegrasyonu ve doğrulamayı yönetir. Alt ajan yalnız açık görev brief'ini yürütür; kendi ajanlarını başlatamaz ve nihai kabul veremez. Aynı iş/model çağrısı gereksiz yere yinelenmez. Antigravity salt-okunur çağrıları ortak kilit nedeniyle eşzamanlı başlatılmaz.

## Kaynakta doğrulanan mevcut durum

- Task profile seçilen profilin sağlayıcı/model/modunu çalışma zamanı rotasına çözer. [router.js](../../../subagent-bridge/src/runtime/router.js#L18-L40) ve [MCP server.js](../../../subagent-bridge/src/frontends/mcp/server.js#L333-L338).
- Batch kodunda hazırlık sırasında kapalı policy kontrolü, görev sahipliği ve DAG kontrolleri vardır. Checkout policy'sinde `parallelBatch.enabled`, `atomicIntegrationEnabled` ve `editEnabled` kapalıdır; `maxWorkers` tek başına batch'i etkinleştirmez. [parallel-batch.js](../../../subagent-bridge/src/services/parallel-batch.js#L701-L755), [parallel-batch.js](../../../subagent-bridge/src/services/parallel-batch.js#L911-L934), [policy.json](../../../config/policy.json#L396-L427).
- Batch önizleme/admission bilgisi gerçek provider faturası veya zorunlu harcama üst sınırı değildir. Checkout policy'sinde global `costBudgetEnforced` kapalıdır; 2026-12-08 aktif health sorgusu maliyet ölçümünü `not_observable`, limit modunu `advisory_only` döndürdü. [policy.json](../../../config/policy.json#L112-L119), [README.md](../../../README.md#L184-L190).
- Hafıza yapılandırması tek `memory.vaultRoot` değerini `vaultRootPath` olarak çözer. Hafıza servisleri ve hook bu yapılandırılmış kökü kullanır; arama bu kökteki notları indeksler. [config.js](../../../subagent-bridge/src/config.js#L271-L315), [memory.js](../../../subagent-bridge/src/memory.js#L320-L357), [memory.js](../../../subagent-bridge/src/memory.js#L392-L419), [memory-hook.js](../../../subagent-bridge/src/services/memory-hook.js#L33).
- `projectCohort` M2 atıf/raporlama alanıdır; hafıza erişim kontrolü değildir. Hafıza profilleri çıktı/retrieval boyutunu sınırlar, Vault kapsamını seçmez. [memory-hook-cohort.js](../../../subagent-bridge/src/services/memory-hook-cohort.js#L129), [memory-profile.js](../../../subagent-bridge/src/services/memory-profile.js#L14).
- Bu nedenle proje-yerel ve paylaşılan kapsam önerisi bugünkü davranış değildir; hafıza araçları ve hook'lar için gerçek kapsam/izin çözümlemesi gerektiren yeni bir mimari değişikliktir. 2026-09-29 tarihli izolasyonun uygulanmaması kararı tarihsel kayıttır; bu yeni kullanıcı ihtiyacı onu geriye dönük değiştirmez, yeni karar olarak yeniden açar. [Tarihsel karar](../yapilmayanlar/IKINCI_BEYIN_PROJE_IZOLASYONU_UYGULANMAYACAK_2026-09-29.md).
- Beş transcript raporu yalnız metin/transcript kanıtı sunar; video görseli veya pazarlama performans iddiaları bağımsız doğrulama sayılmaz. [Video raporları](../videolar/).

## Uygulama sırası ve kabul kapıları

### A. Kod işleri için delegasyon protokolü ve canlı ölçüm

1. **Ne zaman böl:** en az iki bağımsız, doğrulanabilir teslimat varsa; her teslimatın dosya sahipliği ayrılabiliyorsa ve ortak API/tasarım kararı önceden sabitse delegasyon yap. Sıralı bağımlılık, ortak dosya düzenleme, çok dar tek dosya işi veya tek ajan incelemesinden daha pahalı birleştirme bekleniyorsa seri yürüt.
2. **Her alt görev brief'i:** kullanıcı hedefi; alt görevin tek çıktısı; okunabilir/yazılabilir kesin dosyalar; yasak kapsam; bağımlılıklar; seçilen task profile/model ve seçme gerekçesi; doğrulanabilir kabul ölçütü; beklenen rapor (değişen yollar, yapılan iş, doğrulama kanıtı, riskler). Ana orkestratör brief'i verip işi başlatır.
3. **Uygulama yolu:** salt-okunur işler için mevcut `run_*_subagent` profilleri; paralel edit için yalnız mevcut Hades batch + izole worktree/ownership/DAG + exact diff preview + ayrı entegrasyon onayı. Policy'de batch/edit kapalı kalır; bu plan repo veya kullanıcı config'ini açmaz. Canlı edit-batch açılışı ayrı workspace acceptance ve kullanıcı onayıdır.
4. **Entegrasyon:** ana orkestratör her çıktının dosya kapsamını ve kabul ölçütünü denetler; aynı dosya sahipliğinde çakışma varsa birleştirmeyi durdurur. Kaynak kodu entegre etmeden önce test/verify kararını ilgili `AGENTS.md` belirler ve komutları ana orkestratör çalıştırır. Worker sonucu tek başına test kanıtı veya kullanıcı onayı değildir.
5. **İlk ölçüm:** sıradaki doğal kod işinde en az iki bağımsız alt iş varsa fan-out kullan; alt iş sürelerini ve dispatch→kabul toplam duvar saatini, ana orkestratörün delegasyon öncesi kaydettiği seri süre tahminiyle karşılaştır. Tamamlanan üç uygun gerçek işte ölç; yapay/tekrarlı kod işi üretme.
6. **Başarı eşiği:** üç işin en az ikisinde uçtan uca toplam süre seri tahmine göre en az %20 düşük; üçünde de kabul ölçütü/test başarılı; kapsam ihlali sıfır; inceleme ve yeniden işleme süresiyle elde edilen tasarruf tüketilmemiş olmalı. Sağlayıcı maliyeti gerçek ölçülmüyorsa `unknown` raporla ve hiçbir zaman sıfır varsayma. Eşik karşılanmazsa paralel edit önerisini varsayılanlaştırma; uygun alt görevlere özel manuel delegasyon devam edebilir.

### B. Hafıza kapsamı — kod iş paketleri

1. **B1 — Config ve resolver:** Uygulandı. `subagent-bridge/src/config.js` scope defaults `shared-off`/empty allowlist ekler. `subagent-bridge/src/services/memory-scope.js` trusted workspace'i realpath ile doğrular, canonical hash üretir, local/shared kökleri yalnız kişisel state altında çözer, legacy erişimini tek exact workspace hash'ine bağlar ve symlink/path escape'i reddeder. Scope storage korunan deny roots'a eklenir.
2. **B2 — MCP memory tools:** Uygulandı. Hafıza araçlarında strict scope enum'u vardır; varsayılan `project` olur. Shared etkin allowlist olmadan reddedilir. Store proje scope'unda draft yazar. Promote aynı-scope yayın, project-to-shared yayın ve tek-note legacy importini exact source hash'le destekler; source korunur.
3. **B3 — Hook ve cohort ayrımı:** Uygulandı. Hook aramadan önce trusted workspace ve payload `cwd` eşleşmesini, ardından exact `memory.hookWorkspaceHashes` izin listesini doğrular; doğrulama yoksa boş sonuç verir. Project hook kurucusu trusted workspace'i handler'a ekler. Hook shared/legacy kullanmaz; cohort raporlaması erişim izni değildir.
4. **B4 — Eski Vault ve dağıtım:** Uygulandı. Mevcut `vaultRoot` değiştirilmez ve fallback değildir. Legacy yalnız açık `scope: legacy`, tam workspace hash yetkisi ve salt-okunur araçlar üzerinden seçilebilir; tek notun hash doğrulamalı kopyası kaynak Vault'u değiştirmez. Workspace path'i repoya yazılmaz.
5. **B5 — Dokümantasyon, kanıt ve açılış:** README, `AGENTS.md`, skill kaynakları ve MCP tool açıklamaları güncellendi. Synthetic workspace/state, shared allowlist, hash uyuşmazlığı, legacy copy/read-only, hook doğrulaması ve symlink senaryoları için testler eklendi. `npm test`, `npm run verify`, `npm run verify:ci` ve `npm run smoke` zorunlu doğrulama kapılarıdır. Live Hades read-only acceptance yalnız doğrulanan bu checkout süreci yeniden başlatılabiliyorsa yapılabilir; bu uygulama kişisel config, Vault veya canlı süreç değiştirmez.

### B. Hafıza için kabul matrisi

- Proje A'da yerel nota yazım A aramasında bulunur; proje B'de aynı not aramada/okumada görünmez.
- İki worktree ayrı yerel scope alır; shared scope yalnız her iki canonical hash allowlist'e açıkça eklendiğinde ikisinden de seçilebilir.
- MCP input `scope=shared` dese bile shared kapalı/allowlist dışındaysa check, search, read, review, analyze, store ve promote hiçbir dosyaya erişmeden reddedilir.
- Hook, A'nın güvenilir host root'u ile yalnız A'nın yerel notlarını getirir; kökü olmayan/yanlış/symlink edilmiş input'ta boş sonuç üretir; shared nota otomatik enjeksiyon yapmaz.
- `promote_memory` beklenen hash yoksa, hash değişmişse, kaynak local scope dışındaysa veya hedef shared yetkili değilse reddedilir ve kaynak/hedef dosyaları değişmez.
- İlk B1-B5 uygulamasında eski `memory.vaultRoot` ile M2 session kayıtları ve metrics byte-for-byte korundu; hiçbir migration veya sentetik M2 attribution oluşmadı. 2026-12-09 manuel hafıza follow-up'ında M2 kayıtları ayrı olarak temizlendi; Vault notları korundu.

## Dışarıda bırakılan işler ve sınırlar

- Bu uygulamada `config/policy.json`, kullanıcı runtime config'i, Hades process'i veya Vault değiştirilmedi; batch açılmadı, provider çağrısı/pilot başlatılmadı.
- Hafıza otomatik öğrenmez, projeler arasında not kopyalamaz ve eski ortak Vault'u kendiliğinden bölmez.
- Yeni genel swarm/ajan framework'ü, ajanların kendi alt ajanlarını seçmesi, otomatik kota yönlendirmesi ve zorunlu delegasyon eklenmez.
- Önceki kod/doküman inceleme NO-GO deneyi yinelenmez; geçmiş pilot sonucu kod geliştirme sınıfı için ölçüm yerine kullanılmaz.
- Kod doğrulamaları bu uygulama tesliminin parçasıdır; komut ve sonuçlar aşağıdaki durum notuna eklenir. Canlı Hades restart/identity kabulü host sürecinin ayrı doğrulanmasıdır ve repo testlerinin yerine geçmez.

## Uygulama durumu ve kalan kabul kapıları

Repo uygulaması B1→B2→B3→B4→B5 sırasıyla tamamlandı. Shared erişimi kapalı, hash allowlist'leri boş ve legacy Vault dokunulmamış kaldı. Kod testleri ve repo doğrulama sonuçları son durum notunda tutulacak.

Gerçek projelerde shared veya hook erişimi açmak, kullanıcının seçtiği workspace/worktree hash'lerini kişisel config'e eklemesini gerektirir; bu uygulama hiçbir kişisel config değerini açmaz. Canlı Hades restart/identity acceptance, edit-batch ve provider maliyet kapıları ayrı canlı kabul işleridir; bu repo değişikliği onları açmaz. Ölçümlü fan-out değerlendirmesi yalnız kullanıcının sıradaki doğal kod işlerinde yürür.

Repo kod ve sentetik MCP smoke kabulü tamamlandı. Yeniden başlatma sonrası canlı identity resource her iki hash için beklenen checkout kökünü verdi ve rules resource `match` döndürdü. Güncel canlı şema `project` scope seçimini doğruladı; scope henüz başlatılmamış ve arama sonucu boş olduğu için Hades tarafından oluşturulmuş proje hafızası kaydı yok. Canlı workspace kimliği kabulü geçti. Hades veya Vault üzerinde yazma yapılmadı.
