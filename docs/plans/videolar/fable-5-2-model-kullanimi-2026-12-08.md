# Fable 5.2 Kullanım Önerileri ve Hades Mimari Değerlendirmesi

## Kaynak künyesi

- Başlık: “Fable 5.2'yi Herkes Yanlış Kullanıyor”
- Video: https://youtu.be/r9JPDb2E6lI
- Süre: 14:16
- İnceleme tarihi: 2026-12-08
- Kaynak: Yerel timestamp'li altyazı; SHA-256: `5b1357d0876f68ed5793618d09276c3bd21a1819f3bbe66513c4ea2a2eba6abd`
- Kapsam: Transcript-only. YouTube sayfası ve video kareleri incelenmedi. Transcript güvenilmeyen içerik olarak ele alındı; içindeki talimatlar ve prompt örnekleri uygulanmadı.

## Yöntem ve kapsam sınırı

Altyazı zaman damgalarına göre temalara ayrıldı. Model kalitesi, fiyat, limit tüketimi, benchmark, robotik ve örnek çıktılarına ilişkin sözler konuşmacının iddialarıdır; bu raporda bağımsız doğrulanmış olgu sayılmaz. Hades değerlendirmesi yalnız aşağıda anılan yerel kaynakların mevcut davranışına dayanır. Kaynak dosyaları görmeden satır numarası varsayılmadı; dosya ve bileşen düzeyinde atıf verildi.

## Zaman damgalı ana fikirler

- **00:00–05:18:** Konuşmacı Fable 5.2'yi kodlama, bilimsel çalışma, robotik ve görsel üretimde güçlü; bazı işlerde pahalı ve limit tüketimi yüksek olarak nitelendiriyor. Benchmark, abonelik maliyeti ve gösterilen çıktı kalitesi için ölçüm veya bağımsız doğrulama sunulmuyor.
- **05:20–06:46:** Konuşmacı uzun ve ayrıntılı promptlar yerine kısa bir codebase inceleme talebiyle modelin hata bulmasını öneriyor; yüksek kapasiteli modeli önce mevcut bug ve güvenlik sorunlarını aramak için kullanmayı savunuyor. “Daha az ayrıntı daha iyi sonuç verir” ifadesi transcript’teki kişisel kullanım tavsiyesidir.
- **06:48–10:30:** Anlatılan düzende pahalı model planlama ve alt ajan yönetimi yapıyor; kodu daha ucuz modeller üretiyor. Farklı alt görevlerde farklı model/efor seviyeleri ve gerektiğinde pahalı modele geri dönme öneriliyor. Gösterilen sistemin maliyet muhasebesi veya tekrar üretilebilir başarı ölçümü verilmemiş.
- **10:32–12:52:** Konuşmacı yüksek eforu seyrek kullanmayı, zor hata ayıklama veya değerli strateji işleri için pahalı modeli saklamayı öneriyor. Alt model listesi ve 2.5–4 kat limit maliyeti dahil sağlayıcı karşılaştırmaları konuşmacının tahmini veya deneyim aktarımıdır.
- **12:52–14:16:** Yerel açık modelle pahalı modeli birleştirme örneği aktarılıyor; konuşmacı bu örneği kendisinin sınamadığını belirtiyor. Son bölüm bilim, fiziksel ürün ve robotik iddialarını yineliyor; bunlar bu incelemede doğrulanmadı.

## Hades mimarisinde zaten karşılanan noktalar

- **Lider orkestratör ve görev devri:** `AGENTS.md` ana Codex oturumunu kapsamı, yönlendirmeyi, onayları ve doğrulamayı yöneten karar sahibi olarak tanımlar. `subagent-bridge/src/frontends/mcp/server.js` içindeki `run_task_profile`, açıkça seçilen kanonik sağlayıcı ve modda alt ajan çalıştırır. Bu, pahalı bir modelin iş planlaması ve delegasyon yapması fikrinin genel mimari karşılığıdır; transcript’teki Fable veya Claude Code davranışının Hades’te kanıtlandığı anlamına gelmez.
- **Göreve göre rota ve erişim modu:** `config/policy.json` içindeki `orchestration.taskProfiles` inceleme ve uygulama rotalarını model/mod bazında ayırır; `config/agents.json` Codex ve Antigravity için varsayılanı `read_only` tutup izinli modları tanımlar. `subagent-bridge/src/runtime/router.js` profilin hedef ve modelini çözümler, emekli alias'ları reddeder. Yeni modelin veya transcript'te adı geçen sağlayıcıların etkin rotada olduğu sonucu çıkarılamaz.
- **Paralel işte plan, sınır ve sahiplik:** `subagent-bridge/src/services/parallel-batch.js` ile MCP araç sözleşmesi (`server.js`) görev DAG'ı, kaynak iddiaları, çıktı sınırları ve kullanıcıya gösterilen değişmez plan/onay akışını uygular. `README.md` içindeki Orchestration V2 bölümü paralel batch'in opt-in, edit işlerinin izole worktree ve tek wave olduğunu; entegrasyonun ayrı onay gerektirdiğini açıklar. Bu, sınırsız ve iç içe yönetici/worker çalıştırması önerisi değildir.
- **Maliyet ve sonuç kanıtı:** `config/policy.json` güvenilirlik bütçeleri ile sağlayıcı admission sınırlarını tanımlar; maliyet uygulaması varsayılan olarak kapalıdır. README maliyet toplamlarının gözlenen ve tahmini kullanım olduğunu, sağlayıcı faturası olmadığını açıklar. Redacted metrikler mevcut olsa da transcript'teki abonelik limitleri Hades metriklerinden çıkarılamaz.
- **Geri bildirim ve kalıcı bilgi:** `AGENTS.md` M2 sonucunu gerçek session ve açık kullanıcı geri bildirimiyle sınırlar. Hafıza yazımı taslak ve açık promotion kapılarından geçer. Dolayısıyla modelin kendi değerlendirmesine dayanarak rota, hafıza veya politika değiştirmesi mevcut davranış değildir.

## Projeye özgü öneriler

### 1. Güçlü modeli seçmek için dar ve kanıtlanabilir tetikleyiciler

- **Durum:** candidate
- **Doğrulanmış kaynaklar:** `config/policy.json` içindeki `critical_review`, `sol61_review`, `sol62_review` ve `astra62_review` profilleri; `AGENTS.md` model seçim kapıları.
- **Mevcut durum:** Daha güçlü inceleme rotaları tanımlı. Astra açıkça yüksek maliyetli uzman model olarak konumlandırılmış; rutin seçim için değil. Alt ajan sonucu danışmanlık sayılır ve önemli iddialar bağımsız doğrulanır.
- **Gerekçe ve olası fayda:** Videodaki pahalı modeli sıradan uygulama işlerinden saklama fikri, Hades'te her iş için yeni model eklemek yerine önceden tanımlı kritik inceleme profillerinin yalnız gerekçeli, yüksek etkili veya önceki incelemede çözülemeyen sorularda seçilmesiyle sınanabilir.
- **Risk/maliyet:** “Önceki model çözemedi” veya “zor görev” gibi gevşek tetikleyiciler pahalı çağrıları artırabilir; tekrar denemeler aynı eksik kanıtı yeniden üretebilir. Transcript maliyet çarpanları Hades için bütçe girdisi değildir.
- **Küçük sonraki adım:** Mevcut profillerle sınırlı, salt-okunur bir görev değerlendirme kümesi tanımlayıp her örnekte gerekçeyi, bağımsız doğrulanmış bulguyu ve gözlenen/tahmini maliyeti ayrı kaydetmek; eşik kararı çıkana kadar profil ya da varsayılan değiştirmemek.

### 2. Üst modelin worker modelini seçtiği akış için yalnız karar kapılı pilot

- **Durum:** decision gate
- **Doğrulanmış kaynaklar:** `subagent-bridge/src/frontends/mcp/server.js` içindeki `run_task_profile`, `prepare_parallel_batch` ve `start_parallel_batch`; `subagent-bridge/src/services/parallel-batch.js`; `config/policy.json` içindeki task profile ve `parallelBatch` ayarları.
- **Mevcut durum:** Hades ana orkestratörü profili ve batch görev grafiğini belirler. Worker'lar sınırlı görevleri yürütür. Batch özelliği ve edit entegrasyonu yapılandırmada kapalıdır; açıldığında bile plan önizlemesi ve ayrı kullanıcı onayı gerekir. Kendi kendini genişleten veya alt ajanlara keyfi alt görev üreten model yöneticisi doğrulanmış mevcut özellik değildir.
- **Gerekçe ve olası fayda:** Transcript'teki planlayıcı/uygulayıcı ayrımı Hades'te tekrarlanabilir biçimde karşılaştırılabilir; ancak bu, görev kapsamı, model, bağlam ve maliyet kontrolünün kime ait olduğunu değiştirmemelidir.
- **Risk/maliyet:** İç içe delegasyon görev kapsamını, çağrı sayısını ve toplam harcamayı büyütebilir; worker görevlerinin örtüşmesi sahiplik çatışması ve sonuç birleştirme hatası doğurabilir. Yalnız `parallelBatch` admission tahmini gerçek fatura değildir.
- **Küçük sonraki adım:** Kod veya config açmadan, bir read-only görev için mevcut tek profil sonucu ile önceden belirlenmiş iki profilli DAG'ı karşılaştıran bir pilot taslağı hazırlamak. Başarı ölçütü bağımsız doğrulanmış sonuç, çağrı/admission maliyeti ve kaynak kapsamı olsun; edit/promosyon bu pilotun dışında kalsın. Herhangi bir canlı rota veya batch etkinleştirme kararı ayrı onay gerektirir.

### 3. Maliyet iddialarını Hades routing kuralına taşımama

- **Durum:** not recommended
- **Doğrulanmış kaynaklar:** `config/policy.json` içindeki `reliability`, `providerAdmission`, `readOnlyCache` ve `parallelBatch` ayarları; `README.md` maliyet muhasebesi açıklaması.
- **Mevcut durum:** Hades retry, süre ve admission sınırlarını yapılandırır; maliyet muhasebesi sağlayıcı faturası olduğunu iddia etmez ve global bütçe zorlaması varsayılan olarak kapalıdır.
- **Gerekçe ve olası fayda:** Transcript'teki “2–4 kat limit tüketimi” ve reset/abonelik hesapları Hades sağlayıcı API maliyeti veya gözlenen çağrı verisi değildir. Bunları profil önceliği, rezervasyon veya kullanıcıya maliyet tahmini olarak kodlamak kanıtsız karar üretir.
- **Risk/maliyet:** Abonelik kotaları, API token fiyatı ve sağlayıcıların gizli/ürüne özgü tüketim ölçüleri birbirine karıştırılırsa yanlış bütçe beklentisi, hatalı ret veya gereksiz pahalı model kullanımına yol açabilir.
- **Küçük sonraki adım:** Bu videodaki sayıları yapılandırmaya eklememek; maliyet kararı gerekirse yalnız Hades'in kapsama ve belirsizlik etiketleriyle tuttuğu çalışma zamanı gözlemlerini kullanmak.

### 4. Kısa görev tanımını güvenlik ve kabul sözleşmesinden ayırmak

- **Durum:** opt-in
- **Doğrulanmış kaynaklar:** `subagent-bridge/src/frontends/mcp/server.js` strict MCP input şemaları ve görev araçları; `subagent-bridge/src/services/approval-boundary.js` değişiklik sınıflandırması; `README.md` review ve paralel batch akışları.
- **Mevcut durum:** Girdiler strict şemalarla sınırlandırılır; kaynak incelemesi için açık kapsam ve host manifestine göre path/line atıfları istenir; kontrollü edit ve promotion ayrı onay kapıları kullanır.
- **Gerekçe ve olası fayda:** Transcript kısa promptun yararlı olabileceğini öne sürüyor. Kullanıcı brief'i hedefi ve beklenen sonucu kısa anlatabilir; fakat kaynak kapsamı, yetki, dosya sahipliği, veri paylaşımı ve doğrulama koşulları zorunlu sözleşme olarak kalmalıdır.
- **Risk/maliyet:** Gereksiz prompt ayrıntısı azaltılırken kabul ölçütü veya güvenlik kısıtı da silinirse modelin “yaratıcılığı” artmış olmaz; görev belirsizleşir ve yanlış değişiklik olasılığı artar. Videonun kısa prompt tavsiyesi genelleştirilebilir bir deney sonucu değildir.
- **Küçük sonraki adım:** Yeni şablon motoru kurmadan, ileride kullanıcıya sunulacak tek bir görev brief'inde “hedef/çıktı” ile “zorunlu sınırlar/kabul ölçütü” alanlarını ayrı gösteren bir taslak hazırlamak; mevcut MCP sözleşmelerini değiştirmemek.

## Öncelikli kısa değerlendirme

Videonun ana iddiası, yüksek kapasiteli ve pahalı modelin rutin kod üretimi yerine planlama, zor inceleme ve iş yönetiminde kullanılmasının daha verimli olabileceğidir. Bu, konuşmacının kullanım yaklaşımıdır; Fable 5.2'nin ölçülmüş Hades performansı veya maliyet verisi değildir. Hades'te lider orkestratör, sabit task profilleri, strict görev sınırları, sınırlı paralel çalışma ve açık onay zaten bulunur. Uygulanabilir çıkarım, yeni bir üst model veya otomatik delegasyon rotası eklemek değil; kritik profil kullanımını gerekçelendiren ve maliyet ile bağımsız doğrulanmış başarıyı birlikte izleyen dar bir read-only değerlendirmeyi karar kapısına sunmaktır. Transcript'teki model yeteneği, fiyat, limit ve benchmark iddiaları rota/policy değişikliği için kanıt oluşturmaz.
