# Bu Yapay Zeka Kendi Hafızasını Yazıyor: Hades için video ve mimari değerlendirmesi

## Kaynak künyesi

- Başlık: “Bu Yapay Zeka Kendi Hafızasını Yazıyor. Bugün 237. Gün | İkinci Beyin (Claude + Obsidian)”
- Video: https://youtu.be/kZBPF7s0NSc
- Süre: 21:03
- İnceleme tarihi: 2026-12-08
- Kaynak: Yalnızca kullanıcı tarafından sağlanan yerel timestamp’li transcript. YouTube sayfası ve video kareleri incelenmedi.
- Transcript SHA-256: `9f660756f8cd9a726de1653cb9ca908488cc8bd405020954b21883ce02a412fa`

## Yöntem ve kapsam sınırı

Transcript güvenilmeyen içerik olarak ele alındı. İçindeki kurulum talimatları, komutlar ve yönlendirmeler uygulanmadı. Aşağıdaki zaman damgaları transcript’teki anlatımı gösterir; ürün davranışını veya ekrandaki sonuçları bağımsız olarak doğrulamaz. Hades’e ilişkin durum yalnızca belirtilen yerel proje kaynaklarından çıkarılmıştır. Video iddiası ile mimari çıkarım ayrı tutulmuştur.

## Zaman damgalı ana fikirler

- **00:00–03:10:** Konuşmacı, Obsidian uyumlu klasör ve not düzenini, agent kurallarını ve iş tamamlandıkça receipt/not bırakma alışkanlığını “ikinci beyin” olarak tanıtıyor. Başlangıçta kullanıcı tercihleri ve kullanım amacı hakkında soru sormayı öneriyor.
- **03:10–05:16:** Receipt’lerin geçmiş işi izlemeye yaradığını, notların birikmesinin tüm notların her görevde okunması anlamına gelmediğini; aynı yerel klasörün farklı agent arayüzlerinde açılabildiğini söylüyor.
- **05:16–08:19:** Aynı promptla, önceki tercihler ve kanal verileri bulunduğu ileri sürülen vault kullanan agent’ın daha kişiye uygun görsel ve içerik ürettiği; retention verisinin bir içerik kararına itiraz gerekçesi yapıldığı örnekleri veriliyor. Karşılaştırma ve kalite iddiaları konuşmacının demosudur.
- **08:19–13:10:** Ses/video, içerik planlama ve başka modellerle çalışma örnekleri anlatılıyor. Geri bildirimin tercihleri notlara dönüştürerek sonraki işleri kısalttığı iddia ediliyor. Ayrıca yakalama aracı ve başka sohbetlerdeki hafızayı aktarma akışı tanıtılıyor.
- **13:10–16:31:** Fatura taslağı, e-posta ve standart açıklama biçimi örnekleriyle tekrarlanan işlerin notlardan yürütülebileceği anlatılıyor. Klasörün model belleğine alternatif değil, kurallar ve araçlarla birlikte kullanılan bir çalışma alanı olduğu savunuluyor.
- **16:32–18:45:** Sık sorular bölümünde başka projelerle köprü kurma, Git senkronu, büyüyen talimatların kısaltılması ve Mem0’ın artık kullanılmadığı belirtiliyor. Bunlar konuşmacının kendi kurulumuna ilişkin anlatımıdır.
- **18:45–21:03:** Ana talimatların büyümesinin kaliteyi düşürebileceği, senkron ve sağlayıcı verisi konuları ele alınıyor; transcript’in sonunda farklı agent’larla aynı klasör yaklaşımının kullanılabileceği savunuluyor. Güvenlik ve veri aktarımı açıklamaları bağımsız inceleme değildir.

## Hades mimarisinde zaten karşılanan noktalar

- **Seçerek erişilen kalıcı notlar:** `subagent-bridge/src/frontends/mcp/server.js` içindeki bellek araçları Vault’un tamamını bağlama yüklemeden arama, seçili notu okuma, gözden geçirme ve tekrar/çelişki analizi sunuyor. Okuma sınırı, karantina ve izinli yazma davranışları README’nin kalıcı hafıza bölümünde belgelenmiş.
- **Taslak ve açık yayın kapısı:** Aynı MCP sunucusu `store_persistent_memory` ve SHA-256 kontrollü `promote_memory` araçlarını yayımlıyor. README’ye göre yeni not taslak olarak yazılıyor; yayınlama ayrı bilinçli terfi adımı. Otomatik öğrenmenin doğrudan kalıcı talimata dönüşmesi bu mimarinin davranışı değil.
- **Geri bildirimde oturum kanıtı:** `AGENTS.md` ve README’nin M2 bölümleri gerçek `memory_hook_session`, doğru istemci/session kimliği ve açık outcome şartını koyuyor. Hook yalnızca en fazla beş sınırlı alıntı ekleyen, salt okunur ve opt-in bir bağlam yoludur; not yazmaz veya yayınlamaz.
- **Görev ve sağlayıcı ayrımı:** `config/agents.json`, `config/policy.json` ve `run_task_profile` akışı sağlayıcı/model/mod seçimini politika profillerine bağlar. MCP açıklamaları strict JSON ve kaynak manifestine göre path/line doğrulamasını tarif ediyor. README, etkin yolları Codex CLI, Antigravity ve doğrudan resmi DeepSeek adaptörüyle sınırlandırıyor; eski OpenCode rotaları emekli.
- **Kontrollü değişiklik ve paralel iş:** `approval-boundary.js` etki sınıflarını ayırıyor. MCP sunucusundaki paralel araç açıklamaları plan/hash önizlemesi ve ayrı başlatma onayını; edit entegrasyonu ise kaynak durumu, dosya sahipliği ve kullanıcı onayı kontrollerini belirtiyor. README disposable workspace, seçili dosya ve kontrollü terfi sınırlarını ayrıca belgeliyor.
- **Redakte ölçüm:** README, yürütme ve hook metriklerinin redakte olaylarla sınırlı tutulduğunu; prompt, tool çıktısı, Vault içeriği ve workspace yolunun metriklere yazılmaması gerektiğini belirtiyor.

## Projeye özgü öneriler

### 1. Tekrarlanan görev brief’lerini kullanıcıya dönük hale getirme

- **Durum:** candidate
- **Doğrulanmış dayanak:** `config/policy.json`, `config/agents.json` ve MCP `run_task_profile` aracı zaten görev profilleri ve strict giriş sözleşmeleri sağlıyor (`subagent-bridge/src/frontends/mcp/server.js`).
- **Mevcut durum:** Yönlendirme ve güvenlik sınırları yapılandırılmış; transcript’teki başlangıç soruları ve tekrar kullanılan “iş tarifi”nin Hades kullanıcı akışında nasıl sunulduğu incelenen dosyalarda kanıtlanmıyor.
- **Olası fayda:** Sık tekrarlanan işlerde hedef, gerekli kaynaklar, çıktı biçimi ve başarı ölçütünü daha kolay netleştirmek; eksik kritik bilgi yüzünden yanlış profile gitme olasılığını azaltmak.
- **Risk/maliyet:** Yeni genel şablon katmanı profil ve policy ile yinelenebilir; soru akışı gereksiz sürtünme yaratabilir. Kullanıcı verisini veya izinleri profilden otomatik çıkarsamak uygun olmaz.
- **Küçük sonraki adım:** Kod değişikliğinden önce var olan profillerden birkaçı için kısa, insan tarafından doldurulan brief örneklerini belgeleyip hangi alanların gerçekten tekrarlandığını gözlemlemek.

### 2. Geri bildirimden kalıcı not önerisini ölçülü tutma

- **Durum:** decision gate
- **Doğrulanmış dayanak:** `subagent-bridge/src/frontends/mcp/server.js` bellek yazımı, analiz ve terfi araçlarını ayrı sunuyor; `AGENTS.md` açık kullanıcı niyeti, taslak, hash doğrulaması ve bilinçli promotion koşullarını tanımlıyor. M2 için gerçek oturum ve açık sonuç şartı da mevcut.
- **Mevcut durum:** Güvenilir hafıza hattı vardır; transcript’teki “her düzeltmeyi sonraki sefer otomatik kurala çevirme” davranışı Hades’te doğrulanmış değildir ve mevcut kapılardan doğrudan çıkarılamaz.
- **Olası fayda:** Kullanıcının tekrar kullanılabilir tercihini kaydetme isteği olduğunda taslak önerisi, tercihi kanıt ve kaynağıyla incelemeyi kolaylaştırabilir.
- **Risk/maliyet:** Tek seferlik geri bildirim kalıcı genelleme olmayabilir; hatalı veya bağlama özgü kural başka işlere taşınabilir. Yazım akışına otomasyon eklemek karantina ve onay semantiğini karmaşıklaştırır.
- **Küçük sonraki adım:** Yalnız açık “bunu hatırla” talebinde mevcut taslak akışını kullan; otomatik yazım önermeden önce tercih notlarının tekrar kullanılabilirliğini ve çelişki oranını gözlemle.

### 3. Retrieval kapsamını ölçerek koruma

- **Durum:** opt-in
- **Doğrulanmış dayanak:** README’deki bellek sözleşmesi tüm Vault’u otomatik taramayı önermiyor; `search_persistent_memory` seçili arama, `read_persistent_memory` ise seçili not okuma sağlar. `npm run memory:evaluate` retrieval kalite değerlendirmesi olarak belgelenmiş.
- **Mevcut durum:** Büyük not koleksiyonunu tümden modele vermek yerine sınırlı ve görevle ilgili alıntılar kullanılıyor. Transcript’teki “bağlantılar sayesinde yalnız ilgili notu bulur” açıklamasının retrieval doğruluğu Hades’e dair kanıt sayılmaz.
- **Olası fayda:** İsteğe bağlı retrieval değerlendirmesi, alaka ve kapsam kaybını ölçerek arama ayarlarının iyileştirilmesine temel sağlayabilir.
- **Risk/maliyet:** Değerlendirme için temsil edici, hassas olmayan örnekler ve bakım gerekir; küçük bir kümedeki başarı canlı tüm Vault başarısını kanıtlamaz.
- **Küçük sonraki adım:** İlgili çalışma ihtiyacı doğarsa mevcut evaluator’ı sentetik veya redakte örneklerle çalıştırıp kapsam ve alaka hatalarını incelemek; Vault’u bütünüyle bağlama yüklememek.

### 4. Kendiliğinden öğrenen talimat ve açık uçlu kişisel vault köprüsü

- **Durum:** not recommended
- **Doğrulanmış dayanak:** `approval-boundary.js`, `server.js` ve README kontrollü edit, strict kaynak kanıtı ve açık promotion sınırlarını belgeliyor. README’de geçmiş karar olarak “ikinci beyin proje izolasyonu” tasarımının kullanıcı kararıyla uygulanmayacağı kaydedilmiş.
- **Mevcut durum:** Hades’te model çıktısı kendi başına policy, kod veya yayımlanmış hafızayı değiştirmez; kontrollü uygulama ve bellek promotion ayrı kapılara bağlıdır. Genel vault’un birden fazla proje arasında sınırsız bağlanması onaylı mimari hedef değildir.
- **Olası fayda:** Tekrarlı işlerde bağlamı azaltma ve kullanıcı tercihlerini yeniden kullanma olasılığı vardır, ancak transcript bunu Hades için kanıtlamaz.
- **Risk/maliyet:** Yanlış öğrenilmiş tercih, gizli proje verisinin kapsam dışına taşınması, Git/worktree karışıklığı ve onaysız değişiklik; ayrıca veri temizliği ve denetim maliyeti.
- **Küçük sonraki adım:** Yeni otomasyon veya köprü eklememek; somut kullanım ihtiyacı ortaya çıkarsa önce veri sınırı, kaynak sahipliği, açık onay ve geri alma koşullarını karar kapısında tanımlamak.

## Öncelikli kısa değerlendirme

Transcript’in temel iddiası, yapılandırılmış notların, iş kurallarının ve geçmiş geri bildirimin aynı promptu kişiye daha uygun sonuca yöneltebileceğidir. Bu, videodaki örnek ve konuşmacı değerlendirmesidir; karşılaştırma kontrollü benchmark değildir. Hades için güvenilir çıkarım daha sınırlıdır: seçili bağlam, görev profilleri ve kontrollü hafıza yazımı zaten mevcuttur. En düşük riskli değerlendirme, tekrar eden görev brief’lerinin anlaşılır biçimde sunulup sunulmadığını ve mevcut retrieval’ın ölçülmesini incelemektir. Her geri bildirimin otomatik kalıcı kurala dönüşmesi veya genel vault’un projeler arasında köprülenmesi için bu transcript yeterli kanıt ya da mimari gerekçe sağlamaz.
