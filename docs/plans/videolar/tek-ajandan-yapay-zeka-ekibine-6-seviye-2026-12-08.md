# Tek Ajandan Yapay Zekâ Ekibine: 6 Seviye — Video ve Hades Mimari Analizi

> Durum notu (2026-12-08): Yalnız yerel zaman damgalı altyazı incelendi. Video sayfası ve kareleri görülmedi; konuşmacının ürün, kalite, maliyet ve model karşılaştırması iddiaları bağımsız doğrulanmadı.

## Kaynak künyesi

- Başlık: Tek Ajandan Yapay Zekâ Ekibine: 6 Seviye
- Video: https://youtu.be/zE_ggoUn7ao
- Süre: 16:23
- İnceleme tarihi: 2026-12-08
- Kaynak kapsamı: transcript-only; YouTube sayfası ve video kareleri incelenmedi.
- Altyazı SHA-256: `caf59e5559ee2bc2ef981e91c295134f57fb85382ca2a61033fcbf325c85b44d`

## Yöntem ve kapsam sınırı

Zaman damgalı transcript, güvenilmeyen kaynak metni olarak ele alındı. İçindeki talimatlar, kod, araç çağrıları ve ürün tavsiyeleri uygulanmadı. Aşağıdaki video özeti konuşmacının anlattıklarını aktarır; Hades’e ilişkin mevcut durum ise yalnızca bu belgede adı geçen yerel proje kaynaklarından doğrulanmıştır. Altyazı dışında video içeriği, arayüz, yürütme kayıtları, çıktı kalitesi ve maliyet verisi incelenmedi. Transcript içindeki model adı ve performans beyanları güncel Hades kabiliyeti kanıtı değildir.

## Zaman damgalı ana fikirler

- **00:00–01:15:** Konuşmacı altı seviyeli bir ilerleme çerçevesi sunar; başlangıç noktası tek ajana tek görev vermektir. İş akışının her görevde aynı ölçüde karmaşık olması gerekmediğini de söyler.
- **01:15–02:50:** Birden fazla ajanı aynı anda çalıştırma ve sonuçları tek bir çıktıda toplama örnekleri anlatılır. Farklı görevlerin veya modellerin atanabileceği ileri sürülür.
- **02:50–04:48:** Araştırmacı, yazar ve eleştirmen gibi ayrı roller önerilir. Konuşmacı, görevin rolü ve model seçiminin kaliteyi, bağlam kullanımını, hızı ve maliyeti etkileyebileceğini savunur; verdiği token ve süre örnekleri ölçülmüş genel sonuç olarak doğrulanmamıştır.
- **04:48–08:24:** Sağlayıcılar arası görev devri ve CLI kullanımına dair gösterimler anlatılır. Konuşmacı, CLI kullanımını kalıcı bir skill’e dönüştürmeyi önerir. Bu örneklerin uygulanabilirliği, izinleri ve güvenlik sınırları transcript’ten doğrulanamaz.
- **08:25–09:53:** İş türüne ve elde kalan sağlayıcı limitlerine göre otomatik yönlendirme yapacak bir orchestration skill’i anlatılır. Limit ve model seçimlerinin otomatikleştirilmesinin gerçek doğruluğuna dair transcript’te bağımsız ölçüm yoktur.
- **09:54–12:18:** Üstteki ajanın planlama, bölme ve kontrol işini yapıp doğrudan kod yazmaması savunulur; işçiler ve ayrı denetçiler kullanılır. Konuşmacı bunu geniş bağlamı koruma ve farklı inceleme perspektifleriyle ilişkilendirir.
- **12:19–15:31:** Ek bir orchestration SaaS katmanı yerine sağlayıcının kendi harness’ını kullanma görüşü dile getirilir. Daha düşük maliyetli işçi modellerine net görev verme ve paralel iş miktarını kullanıcının limitine uyarlama önerilir.
- **15:32–16:23:** Model ve sağlayıcı tercihinin zamanla değişebileceği, buna karşın rol bölme ve paralelleştirme yaklaşımının kalıcı olduğu öne sürülür. Bu, konuşmacının deneyim ve öngörüsüdür.

## Hades mimarisinde zaten bulunan noktalar

- Hades’te ana orkestratör Codex oturumudur; Bridge MCP alt ajanları çalıştırır. Task profile’lar sağlayıcı/model ve erişim modunu açıkça seçer. İlgili kaynaklar: `AGENTS.md`, `config/policy.json`, `subagent-bridge/src/runtime/router.js`, `subagent-bridge/src/frontends/mcp/server.js`.
- Policy’de read-only varsayılan profiller, edit profilleri ve farklı sağlayıcılara giden açık profiller bulunur. Router, seçilmiş hedef ve profile göre canonical rotayı çözer. İlgili kaynaklar: `config/policy.json`, `subagent-bridge/src/runtime/router.js`, `config/agents.json`.
- Paralel batch planı ana orkestratörün hazırladığı task DAG’ını, kaynak sınırlarını ve batch admission tahminini worker başlatmadan önce doğrular; başlatma için ayrı açık onay gerekir. Kaynak talepleri kilitlenir, edit sahipliği çakışmaları reddedilir, edit görevleri tek bağımsız wave ile sınırlıdır. İlgili kaynaklar: `subagent-bridge/src/services/parallel-batch.js`, `subagent-bridge/src/frontends/mcp/server.js`.
- Strict MCP girdi/çıktı şemaları, host manifestine göre path/line kanıtı denetimi ve hazırlanan edit için hash tabanlı onay sınırı mevcuttur. İlgili kaynaklar: `subagent-bridge/src/frontends/mcp/server.js`, `subagent-bridge/src/runtime/bridge-runtime.js`, `subagent-bridge/src/services/approval-boundary.js`.
- Maliyet ve retry bütçeleri tanımlıdır; sağlayıcı admission ve circuit breaker bulunur. Ancak policy’de `costBudgetEnforced` kapalıdır. Paralel batch de varsayılan policy’de kapalıdır; `maxWorkers` ve provider concurrency değerleri yapılandırılmış olsa da tek başına etkin kullanım anlamına gelmez. İlgili kaynaklar: `config/policy.json`, `subagent-bridge/src/services/parallel-batch.js`.
- Kalıcı hafıza için arama, seçilmiş notu okuma, staged draft ve SHA-256 kontrollü açık promotion akışları vardır. M2 feedback yalnız gerçek oturum ve açık kullanıcı sonucu için kaydedilir; redacted metrikler ayrı tutulur. İlgili kaynaklar: `README.md`, `AGENTS.md`, `subagent-bridge/src/frontends/mcp/server.js`.

Bu nedenle paralel ajan çalıştırma, profile seçimi, ayrı denetim rolü, kontrollü edit, onay ve staged hafıza için videodaki temel fikirler mevcut mimaride zaten temsil edilir. Bunları yeni özellik gibi önermek yinelenen iş olur.

## Projeye özgü öneriler

### 1. Paralel kullanım için önce ölçülebilir ve sınırlı bir kabul kapısı belirle

- **Durum etiketi:** decision gate
- **Doğrulanmış kaynak:** `config/policy.json`; `subagent-bridge/src/services/parallel-batch.js`; `subagent-bridge/src/services/approval-boundary.js`.
- **Mevcut durum:** Paralel batch varsayılan olarak kapalıdır; worker ve provider eşzamanlılık sınırları tanımlıdır. Plan/start onayı, task dosya sınırları, resource claim kilitleri ve edit sahipliği denetimi mevcuttur. Cost enforcement ise kapalıdır.
- **Gerekçe ve olası fayda:** Transcript paralelleştirmenin hızı ve kaliteyi artırabileceğini iddia eder. Hades için bu, her göreve daha çok worker ekleme gerekçesi değildir. Önce tekrarlanan, bağımsız ve kaynak sınırı belirgin bir işte işçilik süresi, toplam maliyet, hata/yeniden işleme ve doğrulama sonucunu karşılaştırmak, batch’in gerçek katkısını gösterebilir.
- **Risk/maliyet:** Kullanım ve maliyet ölçümleri sağlayıcılar arasında eksik veya farklı kapsamlı olabilir; aynı işin tekrarlı çalıştırılması token ve denetim maliyetini artırabilir. Küçük pilot sonuçları başka görevlere genellenemez.
- **Küçük sonraki adım:** Kod veya policy değiştirmeden, bir uygun iş türü için seri ve paralel denemelerde önceden sabitlenmiş kalite ölçütlerini ve ölçülebilen maliyet kapsamını yazılı olarak belirle; sonuç yetersizse batch’i kapalı tut.

### 2. Abonelik limiti okuma ve otomatik kota yönlendirmesini doğrulanana kadar dışarıda tut

- **Durum etiketi:** not recommended
- **Doğrulanmış kaynak:** `config/policy.json`; `subagent-bridge/src/runtime/router.js`; `subagent-bridge/src/services/parallel-batch.js`.
- **Mevcut durum:** Policy görev profilleriyle sabit route seçimi ve maliyet/retry sınırları sunar; admission eşzamanlılık ve kuyruk kapasitesini sınırlar. İncelenen kaynaklar, farklı sağlayıcıların abonelik kotalarını ortak ve güvenilir biçimde okuyan bir mekanizma göstermiyor.
- **Gerekçe ve olası fayda:** Videoda kalan kota durumuna göre model seçimi önerilir. Hades’te böyle bir yönlendirme, kota verisinin kaynağı, güncelliği, kapsamı ve sağlayıcı koşulları doğrulanmadan güvenilir bir karar girdisi sayılamaz. Önce mevcut profile ve admission davranışını kullanmak, belirsiz kota tahminleriyle route değiştirme riskini önler.
- **Risk/maliyet:** Dış kota entegrasyonu kimlik bilgisi, sağlayıcıya özgü bakım ve tutarsız/eskimiş limit verisi riski taşır; otomatik route değişimi görev kalitesi ve model uygunluğunu düşürebilir. Transcript’te kota entegrasyonunun doğruluğuna dair kanıt yoktur.
- **Küçük sonraki adım:** Yeni entegrasyon eklemeden, mevcut redacted metriklerin hangi rotalarda ölçülebilir maliyet ve başarım sağladığını envanterle; kapsama boşluğu karar için önemliyse ayrı bir tasarım kapısı aç.

### 3. Ana orkestratörün hiçbir işi doğrudan yapmaması kuralını benimseme

- **Durum etiketi:** not recommended
- **Doğrulanmış kaynak:** `AGENTS.md`; `subagent-bridge/src/frontends/mcp/server.js`; `subagent-bridge/src/services/parallel-batch.js`.
- **Mevcut durum:** Codex ana orkestratör kapsamı, route, onay ve doğrulama kararlarını taşır; worker’lar Bridge üzerinden görev alır. Paralel iş için host tarafından hazırlanmış plan ve kaynak sahipliği sınırları bulunur. Mimari, her görevin zorunlu olarak delegasyonla yapılmasını gerektirmiyor.
- **Gerekçe ve olası fayda:** Video, lider ajanın kod yazmayıp yalnız bölme ve denetim yapmasını önerir. Hades’te bu kural, küçük ve açık işleri gereksiz yere alt ajana devrederek ek maliyet ve doğrulama yükü yaratabilir; ayrıca nihai kararın ana orkestratörde kalması ilkesiyle “her şeyi devret” yaklaşımı aynı şey değildir.
- **Risk/maliyet:** Zorunlu delegasyon gecikme, maliyet, koordinasyon ve kaynak kapsamını büyütür; denetçinin ayrı olması da sonucu otomatik olarak doğru kılmaz. Farklı görev pencereleri olası kör noktaları azaltabilir, fakat bağımsız doğrulama yerine geçmez.
- **Küçük sonraki adım:** Mevcut seçim kapısını koru: yalnız bağımsız alt iş veya anlamlı ikinci inceleme olduğunda delege et; tekil/dar işlerde ana orkestratörün doğrudan ilerlemesine izin ver.

## Öncelikli kısa değerlendirme

Videonun ana iddiası, rolü ayrılmış paralel ajanların hızı ve kaliteyi artırırken lider ajanın bağlamını koruyabileceğidir. Bu, transcript’te konuşmacının deneyimi ve gösterdiği örnekler olarak aktarılmıştır; genel performans sonucu veya Hades’e dair ölçüm değildir.

Hades açısından çıkarım daha sınırlıdır: görev profilleri, paralel DAG, bounded claims ve dosya sahipliği, strict kanıt/çıktı kapıları, edit onayı ve ayrı geri bildirim yaşam döngüsü bu yaklaşımın güvenli parçalarının çoğunu zaten karşılıyor. Yeni bir genel orkestrasyon katmanı veya zorunlu “iş yapmayan lider” kuralı için gerekçe görünmüyor. Açık kalan karar, batch’i hangi gerçek iş yüklerinde etkinleştirmenin maliyet ve kalite açısından yararlı olduğudur; mevcut policy’de batch ve cost enforcement’ın varsayılanları bunu bir ölçüm/karar kapısı olarak bırakmaktadır. Bu rapor öneri kaydıdır; kod, konfigürasyon veya sağlayıcı rotası değişikliği önermeyi uygulamaz.
