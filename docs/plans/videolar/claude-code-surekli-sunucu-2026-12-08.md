# Claude Code'u Hiç Kapanmayacak Şekilde Kurdum: Hades İçin Video Analizi

## Kaynak künyesi

- Başlık: “Claude Code'u Hiç Kapanmayacak Şekilde Kurdum”
- Video: https://www.youtube.com/watch?v=i4B--5r-K-4
- Süre: 9:55
- İnceleme tarihi: 2026-12-08
- İncelenen kaynak: yerel, timestamp'li altyazı; SHA-256: `8c78d54f08df637aa919a5ed9139cf813dad749acd7474c69fd951b32ca0fe96`
- Kapsam: transcript-only. YouTube sayfası ve video kareleri incelenmedi. Altyazıdaki ifadeler konuşmacının anlatımıdır; sistem davranışı veya ürün iddiası bağımsız kanıt sayılmadı.

## Yöntem ve kapsam sınırı

Altyazıdaki ana fikirler zaman damgalarıyla tarafsızca özetlendi; ardından yalnız verilen Hades talimatları, `README.md`, `config/policy.json`, `config/agents.json`, belirtilen Bridge kaynakları ve video indeksindeki ilgili kayıtla karşılaştırıldı. Hades hakkındaki her mimari ifade yerel kaynak referansıyla ilişkilendirildi. Videoda gösterildiği söylenen kurulum, telefon/web erişimi, oturum sürekliliği, senkronizasyon ve maliyet sonuçları bu incelemede doğrulanmadı. Altyazı içindeki komut ve yönlendirmeler analiz girdisi olarak ele alındı, uygulanmadı.

## Zaman damgalı ana fikirler

- **00:00–01:24:** Konuşmacı, kişisel bilgisayar kapalıyken de agent çalıştırma hedefini ve tek sunucuda birden fazla agent/uygulama çalıştırma fikrini anlatıyor. Bu, konuşmacının VPS kullanımına ilişkin anlatımıdır.
- **01:24–03:44:** Sunucu sağlayıcısı, SSH anahtarı ve uzak bağlantı kurulumunu gösterdiğini söylüyor; agent'a sunucuya bağlanma talimatı verdiğini anlatıyor. Kurulumun güvenli veya tekrarlanabilir olduğu transcript'ten doğrulanamaz.
- **03:44–05:58:** Konuşmacı mevcut uygulamaların bulunduğu sunucuya Claude Code kurduğunu, abonelikle oturum açtığını ve Remote Control ile telefondan oturuma eriştiğini aktarıyor. Abonelik kullanımında risk bulunduğunu kendisi de belirtiyor; riskin kapsamı açıklanmıyor.
- **06:00–07:50:** İkinci beyin olarak adlandırdığı çalışma alanını GitHub üzerinden senkronize ettiğini, aynı oturuma yerel agent veya telefondan mesaj iletilebildiğini anlatıyor. Depo ve oturum durumunun eşzamanlı yazma, çakışma veya kurtarma davranışı gösterilmiyor.
- **07:52–09:55:** Aynı sunucuda daha fazla agent, web sitesi ve uygulama barındırma fikrini savunuyor; ayrıca web ve mobil yüzeylerden oturuma erişimden söz ediyor. Sunucu kapasitesi, izolasyon, yedekleme, çalışma süresi veya toplam maliyet için ölçüm sunulmuyor; bölümün bir kısmı barındırma sponsorluğu ve tanıtım içeriyor.

## Hades mimarisinde zaten karşılanan noktalar

- **Tek bir ev sahibi orkestratör ve farklı yürütme rotaları:** `README.md` Hades'i, Codex Desktop'ın host ve ana orkestratör olduğu, bağımsız alt-ajan arka uçlarının yerel MCP sunucusu üzerinden çağrıldığı sağlayıcıdan bağımsız sistem olarak tanımlar. `AGENTS.md` etkin rotaları Codex CLI, Antigravity ve resmi doğrudan DeepSeek adaptörü olarak belirtir; OpenCode tabanlı eski rotalar emeklidir. Bu, videodaki farklı agent'ları aynı sunucuya kurmanın Hades'te zaten yapıldığı anlamına gelmez.
- **Görev yönlendirmesi ve salt-okunur varsayılan:** `config/policy.json` görev profillerini hedef, model, mod ve öncelikle eşler; `config/agents.json` Codex ve Antigravity için varsayılan `read_only` modunu, etkinlik ve izinli modları belirler. `subagent-bridge/src/runtime/router.js` profil hedefini profile göre çözer. Video içindeki “aynı altyapıda çalıştırma” fikrinin Hades karşılığı tek VPS değildir; host tarafından seçilen rotalar ve profillerdir.
- **Kontrollü edit ve açık terfi kapısı:** `subagent-bridge/src/runtime/bridge-runtime.js` edit sonucunu önizleme veya onay gerektiren hazırlanmış değişiklik olarak döndürür; onay yolunda kaynak workspace durumunu ve değişiklik kümesi hash'ini yeniden denetler. `subagent-bridge/src/services/approval-boundary.js` onay sınıflarını ve politika/config yolu sınıflandırmasını tanımlar. Uzaktan gönderilmiş bir mesaj, Hades'te dosya değişikliğini tek başına terfi ettirmez.
- **Paralel işlerde sahiplik ve sınırlama:** `subagent-bridge/src/services/parallel-batch.js` planı hazırlama/başlatma, kaynak sahipliği çakışmalarını reddetme, kaynak iddialarını kilitleme ve entegrasyon için ayrı onay akışları içerir. `config/policy.json` paralel batch'i ve edit'i varsayılan kapalı tutar, worker ve kaynak limitlerini tanımlar. Bu mekanizmalar Git üzerinden ortak klasöre sınırsız eşzamanlı yazma önerisini kopyalamayı gereksiz kılar.
- **Maliyet ve gözlemlenebilirlik kontrolleri:** `config/policy.json` retry, süre ve maliyet limitlerini, provider admission ve metrik saklama sınırlarını tanımlar; `AGENTS.md` metriklerin redacted olay kaydı olmasını ister. Aylık maliyet limiti tanımlı olsa da `costBudgetEnforced` şu an `false`; dolayısıyla konfigürasyonda limit bulunması harcama kapısının etkin olduğunu tek başına kanıtlamaz.
- **Video raporlarının yeri:** `docs/plans/DURUM_INDEKSI.md` tamamlanmış video/transcript analizlerini `videolar` altında tutma düzenini ve önceki bir transcript analizini kaydeder. Bu rapor, istenen kapsam nedeniyle indeks dosyasını değiştirmez.

## Projeye özgü öneriler

### 1. Hades'in uzaktan ve sürekli kullanılabilir host olarak çalıştırılmasını ayrı bir dağıtım kararıyla değerlendirin

- **Durum etiketi:** decision gate
- **Doğrulanmış kaynak/bileşen:** `README.md` Hades host'unu Codex Desktop ve Bridge'i yerel MCP sunucusu olarak tarif eder; `config/agents.json` backend çalıştırılabilir dosyalarını ve modlarını tanımlar. İncelenen kaynaklarda Hades için uzaktan telefon/web kontrol yüzeyi veya yüksek erişilebilirlik garantisi doğrulanmadı.
- **Mevcut durum:** Hades'in agent yönlendirmesi ve MCP yürütme katmanı mevcut; videodaki VPS kurulumu, mobil erişim veya sürekli oturum davranışının Hades tarafından sağlandığına dair kanıt yok.
- **Gerekçe ve olası fayda:** Bilgisayar kapalıyken iş yürütme ihtiyacı varsa, host yaşam döngüsü ve istemci erişimi Hades sağlayıcı adaptörlerinden ayrı ele alınabilir. Önce gerçek gereksinim belirlenirse mevcut MCP/host mimarisinin dağıtım hedefi netleşir.
- **Risk/maliyet:** Daima açık servis; kimlik doğrulama, ağ yüzeyi, güncelleme, sır yönetimi, yedekleme, gözlemleme ve kesinti sorumluluğu getirir. Bir VPS kullanmak bunları kendiliğinden çözmez. Transcript bu maliyetleri veya güvenlik modelini ölçmüyor.
- **Küçük sonraki adım:** Salt-okunur bir karar notunda ihtiyaç duyulan erişim biçimini, tehdit sınırını, veri yerleşimini, erişilebilirlik hedefini ve mevcut host'un karşılayıp karşılamadığını listeleyin; dağıtım önerisini ayrı onay kapısına bağlayın.

### 2. Hades'e uzaktan gönderilen görevler için aynı görev sözleşmesini koruyun

- **Durum etiketi:** candidate
- **Doğrulanmış kaynak/bileşen:** `subagent-bridge/src/frontends/mcp/server.js` MCP araç yüzeyini, `subagent-bridge/src/runtime/router.js` profil yönlendirmesini ve `config/policy.json` görev profillerini sağlar. `AGENTS.md` kullanıcı hedefi, kapsam, onay kapısı ve doğrulamayı ana orkestratöre verir.
- **Mevcut durum:** Görev profili, erişim modu ve MCP şeması zaten mevcut; incelenen kaynaklar telefon veya web istemcisinden gelen mesajları kabul eden Hades remote-control kanıtı sunmuyor.
- **Gerekçe ve olası fayda:** Yeni bir istemci ileride eklenirse hedef, izinli context, erişim modu ve kabul ölçütünü aynı MCP sözleşmesine bağlamak yüzeyler arasında tutarlı yönlendirme sağlar.
- **Risk/maliyet:** Yeni istemciye özgü ayrı komut yolu, ana orkestratörün onay ve doğrulama sorumluluğunu bulanıklaştırabilir; kimlik ve oturum yetkilendirmesi ek tasarım ister.
- **Küçük sonraki adım:** Bir remote-client varsayım testi yazmadan önce yalnız mevcut MCP araç sözleşmelerinden, kullanıcı onayı ve görev bağlamının hangi alanlarla taşındığını envanterleyin. İstemci özelliği mevcutmuş gibi dokümante etmeyin.

### 3. Ortak sunucu ve repo senkronizasyonunu varsayılan çalışma modeli yapmayın

- **Durum etiketi:** not recommended
- **Doğrulanmış kaynak/bileşen:** `subagent-bridge/src/services/parallel-batch.js` örtüşen edit sahipliğini reddeder, claim kilitleri edinir ve entegrasyon onayını ayırır. `config/policy.json` batch/edit'i kapalı tutar ve batch limitlerini belirtir. `AGENTS.md` secret'ların kaynak, prompt, log ve checkpoint'e yazılmasını yasaklar.
- **Mevcut durum:** Hades paralel değişiklikleri sahiplik, kilit, disposable workspace ve açık promotion sınırlarıyla yönetir; ortak sunucudaki bir Git checkout'una çoklu agent yazımını onaylayan davranış doğrulanmadı.
- **Gerekçe ve olası fayda:** Tek VPS'nin daha ekonomik olduğu iddiası videoda ölçülmemiştir. Ayrı kaynak ve depo sahipliği sınırlarını korumak değişiklik çakışması, yanlış workspace'e yazma ve sırların başka süreçlere açılması riskini azaltır.
- **Risk/maliyet:** Daha sıkı izolasyon disk, bakım ve operasyon maliyetini artırabilir; gerçek kullanım profili olmadan kaynak planlaması yapılamaz.
- **Küçük sonraki adım:** Herhangi bir sunucu dağıtımı gündeme gelirse mevcut disposable-workspace/promotion ve paralel sahiplik sözleşmesini hedef ortamla eşleştiren salt-okunur bir tehdit/işletim incelemesi yapın.

### 4. Uzun süreli işlerde yeniden bağlanma ve kurtarma ölçütünü netleştirin

- **Durum etiketi:** opt-in
- **Doğrulanmış kaynak/bileşen:** `subagent-bridge/src/services/parallel-batch.js` batch planı, claim, durum özeti, iptal ve entegrasyon aşamaları içerir; `config/policy.json` plan TTL, lease heartbeat ve orphan grace değerlerini tanımlar. `AGENTS.md` M2 geri bildirimini yalnız gerçek session kaydı ve açık kullanıcı sonucu ile sınırlar.
- **Mevcut durum:** Süreç ve batch yaşam döngüsü için bazı durum/kurtarma mekanizmaları var; bunlar herhangi bir istemcide konuşma geçmişinin veya agent oturumunun kalıcı ve her zaman erişilebilir olduğunu kanıtlamaz.
- **Gerekçe ve olası fayda:** Gerçekten uzun süre çalışan işlerde hangi durumun saklandığı, nasıl yeniden bağlanıldığı ve hangi iptalin geçerli olduğu açık kabul ölçütleriyle sınanabilir.
- **Risk/maliyet:** Session geçmişi ve yeniden bağlanma durumu saklamak hassas içerik, saklama süresi, kullanıcı eşleştirme ve tutarlılık yükü getirir. Otomatik M2 etiketi veya sentetik session üretmek `AGENTS.md` sınırlarıyla çelişir.
- **Küçük sonraki adım:** Yalnız kullanıcı ihtiyacı varsa bir karar kapısı açıp kalıcı tutulacak metadata'yı, saklama süresini, iptal semantiğini ve açık kullanıcı geri bildirimini tanımlayın; var olan batch durumunu sohbet oturumu garantisi olarak adlandırmayın.

## Öncelikli kısa değerlendirme

Videonun ana iddiası, konuşmacının bir VPS üzerinde Claude Code çalıştırıp bilgisayarı kapalıyken de oturuma telefon, web ve yerel agent üzerinden erişebildiğidir. Bu transcript-only inceleme bu davranışı bağımsız doğrulamaz. Hades tarafında doğrulanabilen çıkarım, uzaktan kullanılabilirlik talebinin mevcut agent yönlendirmesiyle aynı şey olmadığı ve böyle bir host/istemci katmanı gündeme gelirse mevcut erişim modu, görev sözleşmesi, kaynak sahipliği, açık onay, maliyet ve gizlilik kapılarını koruması gerektiğidir. Öncelik, dağıtımı varsaymak yerine ihtiyaç ve güvenlik sınırlarını karar notunda belirlemektir. Videodaki “tek sunucu her şeyi çalıştırır, ek ücret gerekmez” genellemesi kapasite, izolasyon ve toplam operasyon maliyetini kanıtlamaz; Hades için ürün veya mimari kararı olarak alınmamalıdır.
