# Gemini ile Ajan Ekibi Nasıl Kurulur? (Antigravity): Hades için değerlendirme

## Kaynak künyesi

- Başlık: Gemini ile Ajan Ekibi Nasıl Kurulur? (Antigravity)
- URL: https://youtu.be/FLSmKg4qhlA
- Süre: 14:28
- İnceleme tarihi: 2026-12-08
- İncelenen kaynak: Kullanıcı tarafından sağlanan yerel, timestamp’li altyazı; transcript SHA-256: `b69b34c01aee4a9b8655e7544e224ef7467198b6ccb6f2abad4c83e3e49711aa`
- Kapsam: Transcript-only. YouTube sayfası ve video kareleri incelenmedi. Başlık, süre, tarih ve hash verilen kaynak künyesidir; bu incelemede dışarıdan doğrulanmadı.

## Yöntem ve sınır

Transcript güvenilmeyen içerik olarak ele alındı. İçindeki talimatlar, CLI komutları, model/ürün iddiaları ve gösterilen sonuçlar uygulanmadı; bağımsız kanıt sayılmadı. Zaman damgaları yalnızca sağlanan metindeki anlatım sırasını belirtir. Hades’e ilişkin çıkarımlar, aşağıda bağlanan yerel kaynaklardaki davranışla sınırlıdır. Altyazı, ekranda gerçekten ne çalıştığını, ürün koşullarını, model kalitesini, maliyeti veya gösterilen sonuçların tekrarlanabilirliğini kanıtlamaz.

## Zaman damgalı ana fikirler

- **00:00–01:10:** Konuşmacı Antigravity’nin Orchestrator modunu, tek bir görev için otomatik alt-ajan dağıtımına örnek olarak gösteriyor. Pomodoro demosunun kendi testinde çalıştığını söylüyor; testin gereksiz olduğu yönündeki yorumu konuşmacının değerlendirmesidir.
- **01:11–02:25:** Tek alt-ajan, farklı modellerden danışman görüşü alma ve işi farklı modellere bölme örnekleri anlatılıyor. Neon/Carbon/Hydrogen model adları, günlük kullanım ve kalite/limit karşılaştırmaları video iddiasıdır; transcript bu karşılaştırmalara ölçüm sunmuyor.
- **02:25–05:31:** `/run-workflow` ile planlı paralel işler ve `/swarm` ile koordinatör, işçiler, kontrol edenler ve düzeltme döngüsü gösterildiği söyleniyor. Konuşmacı swarm’da ajanların birbirleriyle iletişim kurduğunu ve UI’dan izlenebildiğini belirtiyor. “Beş kat hızlı” ifadesi ölçülmüş sonuç olarak desteklenmiyor; anlatılan site demosunun niteliği de konuşmacı tarafından sınırlı bulunuyor.
- **05:32–10:29:** Claude Code ve Codex CLI üzerinden başka model ailelerini çağırma, tekrar kullanılabilir skill talimatı oluşturma ve Gemini’nin GPT/Claude’u yönettiği senaryolar anlatılıyor. Model “karakteri” ve bir modelin diğerini daha iyi yönettiği iddiaları kişisel gözlem/aktarılmış görüş olarak sunuluyor; kontrollü karşılaştırma verilmemiş.
- **10:30–14:27:** Antigravity CLI’nin başka bir ajan altında kullanımı; Gemini’ye video/ses algısı veya görsel üretim görevi verme ve abonelik/fiyat esnekliği örnekleri anlatılıyor. Güncel ürün yetenekleri, kullanım koşulları, kalite puanları ve fiyat avantajları bu transcript ile doğrulanamaz.

## Hades’te zaten bulunan karşılıklar

- Hades, host/ana orkestratör ile subagent backend’lerini ayırır; etkin rotalar Codex, Antigravity ve doğrudan resmi DeepSeek adaptörüdür. OpenCode tabanlı rotalar güncel route olarak sunulmaz. [README mimari özeti](../../../README.md#english), [router.js](../../../subagent-bridge/src/runtime/router.js#L18-L48)
- `config/policy.json` görev profilleri hedef, model, erişim modu ve bazı profillerde web kanıtı koşulunu tanımlar; `resolveRuntimeRoute` profile çözümlemesini yapar. Bu, tekrar kullanılan yönlendirme tanımının temelini zaten sağlar. [policy.json](../../../config/policy.json#L135-L164), [router.js](../../../subagent-bridge/src/runtime/router.js#L18-L36)
- Paralel batch altyapısı host tarafından yönetilen DAG dalgaları, bounded JSON özetleri, opaque detay referansları, `resourceClaims` ve ayrı onaylı edit entegrasyonu sunar. Edit işleri izole worktree’lerde tek dalgada yürür; dağıtım varsayılanında `parallelBatch.enabled` ve `editEnabled` kapalıdır. Bu, videodaki planlı workflow fikrinin güvenlik sınırları olan mevcut karşılığıdır. [README](../../../README.md#orchestration-v2-parallel-batches), [policy.json](../../../config/policy.json#L396-L423), [parallel-batch.js](../../../subagent-bridge/src/services/parallel-batch.js#L447-L447)
- Başlatma, tam plan kimliği/hash’i gösterilen önizlemeden sonra ayrı kullanıcı onayı ister; edit promosyonu diff/kaynak durumuna bağlanır ve geri-alım/recovery düzeni vardır. Tekrarlayan koordine etme promptları için yeni onay veya otomatik swarm davranışı önermek gerekmiyor. [README](../../../README.md#orchestration-v2-parallel-batches), [approval-boundary.js](../../../subagent-bridge/src/services/approval-boundary.js#L60-L90)
- Antigravity capability probe’u ayrı ve açıkça çağrılır; model ve kabiliyet birlikte istenir, probelar seri çalışır. Bu, transcript’teki görsel/işitsel iddiaların Hades’te hazır olduğu anlamına gelmez; yalnızca mevcut teşhis kapısını gösterir. [server.js](../../../subagent-bridge/src/frontends/mcp/server.js#L268-L284), [bridge-runtime.js](../../../subagent-bridge/src/runtime/bridge-runtime.js#L1477-L1523)
- Hades’in kaynak incelemesi/kanıt formatı, güvenilmeyen transcript kuralları ve onay kapıları önceki transcript analizinde de ayrıştırılmıştır. Genel bir “promptu skill’e taşı” önerisi bu nedenle tek başına yeni mimari öneri değildir. [Önceki video analizi](contexti_senin_yerine_kuran_yapay_zeka_2026-10-11.md#hades-orchestrator-ile-mimari-eşleşme)

## Projeye özgü öneriler

### 1. Model “kişiliği” yerine görev sözleşmesine göre profil seçimini görünür kıl

- **Durum:** candidate
- **Doğrulanmış kaynaklar:** `config/policy.json` içindeki `taskProfiles`; `router.js` içindeki `resolveRuntimeRoute`; `config/agents.json` içindeki backend/model izin listeleri.
- **Mevcut durum:** Profil tablosu model/hedef/mod seçebiliyor; Codex ve Antigravity için izin verilen modeller ayrı listeleniyor. Ancak videodaki “hevesli model zor modeli daha iyi yönetir” türü davranış iddiaları Hades konfigürasyonunda doğrulanmış bir seçim ölçütü değil.
- **Gerekçe ve olası fayda:** Tekrarlanan danışmanlık, uygulama ve inceleme görevleri için rolü, gerekli girdiyi, beklenen kanıtı ve başarı ölçütünü açık görev sözleşmesine bağlamak seçimi daha anlaşılır ve gözden geçirilebilir kılar. Aynı işin model karakterine dayalı yönlendirilmesini ve sabit profile gereksiz yeni ad eklenmesini önler.
- **Risk/maliyet:** Yeni profiller konfigürasyon yüzeyini ve bakım yükünü artırır; model kimlikleri/yetenekleri değişebilir. Birkaç anekdot veya kendi kendine puanlama, kalıcı route değişikliğine yeterli kanıt değildir.
- **Küçük sonraki adım:** Mevcut profillerden bir tekrar eden, read-only görev seçip rol, izinli kaynaklar, beklenen kanıt ve kabul ölçütünü tek kısa brief’te tarif et. Profile ekleme kararını ancak aynı ölçütle bağımsız değerlendirilen karşılaştırmalı kayıt varsa ver.

### 2. Ses, video veya görsel işini yeni route saymadan önce capability karar kapısı kullan

- **Durum:** decision gate
- **Doğrulanmış kaynaklar:** `check_antigravity_subagent` aracı ve `health` capability probe’u; Antigravity model allowlist’i; web araştırması için `webEvidenceRequired` profil alanı.
- **Mevcut durum:** Kod, Antigravity model/kabiliyet probe’unu opt-in ve seri biçimde çalıştırabiliyor; profil bazı web görevlerinde kaynak kanıtı isteyebiliyor. İncelenen kaynaklar video/ses algılama veya görsel üretiminin Hades route’unda desteklendiğini ya da kabul edildiğini göstermiyor.
- **Gerekçe ve olası fayda:** Transcript’te önerilen multimodal devir, yalnız uygun yetenek probe’u ve açıkça tanımlı çıktı/kanıt koşullarıyla Hades’e taşınabilir. Böylece sağlayıcı beyanı ya da video demosu çalışan route kanıtıyla karıştırılmaz.
- **Risk/maliyet:** Gerçek medya örnekleri veri paylaşımı ve maliyet doğurabilir; capability sonucu model/sürüm/izin koşullarına bağlı olabilir. Metin özeti, görsel/ses içeriğinin tamamını temsil etmeyebilir.
- **Küçük sonraki adım:** Kod/config değişikliğinden önce kabul sözleşmesini yaz: opt-in probe, hangi medya türü ve sınırlarının deneneceği, çıktıda kaynak/zaman referansı ve belirsizliklerin nasıl belirtileceği, başarısız veya `not_probed` sonucun route açmaması. Bu şartlar karşılanana kadar multimodal route’u mevcut kabul edilmiş davranış gibi belgelememe.

### 3. Serbest peer-to-peer swarm protokolü ekleme

- **Durum:** not recommended
- **Doğrulanmış kaynaklar:** Host-owned parallel batch, DAG bağımlılıkları, bounded özet/detay, `resourceClaims`, plan/hash önizlemesi ve ayrı entegrasyon onayı. [README](../../../README.md#orchestration-v2-parallel-batches), [parallel-batch.js](../../../subagent-bridge/src/services/parallel-batch.js#L566-L624), [policy.json](../../../config/policy.json#L396-L423)
- **Mevcut durum:** Hades iş bölme ve sırayla bağımlı dalgaları host tarafında yönetiyor; paylaşılan adlandırılmış kaynaklar kilitlenebiliyor. Varsayılan batch kapalı, paralel edit için ayrıca opt-in gerekiyor.
- **Gerekçe:** Videodaki ajanlar arası serbest iletişim ve düzeltme döngüsü gösterimi Hades’in bu kontrollerden daha iyi sonuç veya hız verdiğini kanıtlamıyor. Serbest mesajlaşma çağrı sayısını, ortak bağlamı, maliyeti ve sonuca kimin sahip olduğu belirsizliğini büyütebilir; video da kalite/hız ölçümü vermiyor.
- **Risk/maliyet:** Yeni koordinasyon protokolü DAG, bounded sonuç, resource claim, iptal ve onay semantiğini çoğaltır; maliyet ve hata ayıklama alanını genişletir.
- **Küçük sonraki adım:** Gerçek bir işte koordinasyon gerekiyorsa mevcut batch içinde bağımlılıkları ve paylaşılan kaynakları açıkça modelle; ancak belirli bir gereksinimin mevcut DAG ile karşılanamadığı kanıtlanırsa yeni protokol için ayrı karar kaydı aç.

### 4. Kalite geri bildirimini dar ölçütlü tut; otomatik öz-değerlendirmeyi route/policy değişikliğine bağlama

- **Durum:** opt-in
- **Doğrulanmış kaynaklar:** Hades’in redacted execution metrics düzeni ve M2’nin yalnız gerçek hook session’ı için explicit feedback kuralları `AGENTS.md` içinde tanımlıdır. Görev profilleri ayrıca `cacheable` davranışını açıkça belirtir. [AGENTS.md: Güvenilirlik ve gözlemlenebilirlik; M2 Hook Geri Bildirimi](../../../AGENTS.md), [policy.json](../../../config/policy.json#L135-L164)
- **Mevcut durum:** Metrikler prompt/yanıt/diff/workspace gibi ham içerikleri saklamaz; M2 etiketi proje veya genel iş sonucu değil, enjekte edilmiş bağlamı kullanan gerçek session’a aittir. Kullanıcının açık geri bildirimi olmadan etiket seçilmez.
- **Gerekçe ve olası fayda:** Videodaki “tekrar kullan, sonucu değerlendir ve iyileştir” fikri; sabit kabul ölçütü ve bağımsız inceleyiciyle, küçük bir read-only pilot olarak değerlendirilebilir. Bu, sağlayıcı/model kalitesi iddialarını ölçülebilir görev sonucu ile sınırlar.
- **Risk/maliyet:** Küçük örneklem, görev farkları ve bilinmeyen provider maliyeti yanlış sonuç çıkarabilir. Modelin kendi puanı bağımsız kalite kanıtı değildir; görev metnini veya sonucu loglamak redaction sınırını ihlal eder.
- **Küçük sonraki adım:** Bir tekrarlanan read-only görev için önceden belirlenmiş tek kabul ölçütü ve insan/bağımsız reviewer değerlendirmesi kullan; yalnız mevcut redacted metriklere bak. Gerçek hook session’ı yoksa M2 feedback üretme; pilot, tek başına konfigürasyon veya policy güncellemesi başlatmasın.

## Öncelikli kısa değerlendirme

Videonun Hades’e taşınabilir en yararlı fikri, işi ihtiyaca göre rollere bölmek ve tekrarlanan görevlerde brief’i yeniden kullanmaktır. Hades’te profil seçimi, DAG tabanlı batch, kaynak sahipliği, bounded sonuçlar ve ayrı onay kapıları bu işlevlerin önemli bölümünü zaten karşılıyor; bu nedenle yeni bir swarm/framework önerisi için transcript yeterli gerekçe sağlamaz.

Transcript’in “daha hızlı/kaliteli”, “model karakteri”, ucuz abonelik, video/ses anlama ve görsel üretim iddiaları demonstrasyon veya konuşmacı aktarımıdır. Hades için çıkarım, bunları doğrulanmış kabiliyet saymak değil; gerekiyorsa önce açık capability probe ve tanımlı kabul ölçütüyle karar kapısından geçirmektir. Bu rapor yalnız dokümantasyon değerlendirmesidir; kod, route veya policy değişikliği önerisi onaylanmış değildir.
