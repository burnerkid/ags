# AGS Akademi — iPad Çalışma Koçu (PWA)

**MEB-AGS (Akademi Giriş Sınavı)** hazırlık sürecin için özel olarak tasarlanmış; **iPad'de uygulama gibi tam ekran ve çevrimdışı çalışan**, kurulum gerektirmeyen akıllı çalışma planlayıcı, soru takibi ve eksik analiz uygulamasıdır.

## ✨ Öne Çıkan Özellikler

- **Resmî MEB-AGS Müfredatı (80 Soru / 110 Dk):** Eğitim Bilimleri (30), Sözel Yetenek (15), Sayısal Yetenek (15), Mevzuat (8), Tarih (6), Türkiye Coğrafyası (6) ve isteğe bağlı **ÖABT (50 Soru)** şablonları.
- **Otomatik Haftalık Program Oluşturucu:** Seçtiğin stratejiye (*Dengeli Gelişim*, *Eksik Kapatma Kampı*, *Konu Bitirme*, *Deneme & Hız Sprinti*), günlük süre/soru bütçene ve gerçek soru analizine göre **neden çalışman gerektiğini** ve **nasıl çalışman gerektiğini** (taktik maddeleriyle) içeren haftalık bloklar üretir.
- **Soru Çözme Stüdyosu (3'ü 1 Arada):**
  - **Özgün MEB-AGS Soru Bankası:** 6 AGS dersinin tamamını kapsayan 72 adet telifsiz, 5 şıklı ve çözümlü soru (eksik konulara göre otomatik test, karma mini deneme, yanlışları tekrar çözme, şık eleme ve turlama bayrağı).
  - **iPad PDF + Akıllı Optik Form:** Kendi yasal PDF'lerini (Pegem, Benim Hocam, İndeks Akademi vb.) veya basılı kitaplarını sağdaki A–E optik formda işaretleyip cevap anahtarıyla otomatik D/Y/B okuma ve analize kaydetme.
  - **Otomatik PDF `✓` (Tik) / `✗` (Çarpı) Tarayıcı:** Apple Pencil, GoodNotes, Notability veya PDF Markup ile işaretlediğin PDF'teki doğru/yanlış/boş sayılarını otomatik algılar, sayfa önizlemesinde etkileşimli kutucuklarla doğrulatır ve tek dokunuşla analize/programa işler.
  - **Kendi PDF'lerinden Otomatik Soru Çıkarıcı & İçe Aktarma:** iPad Dosyalarındaki 1 veya çoklu PDF'i (2 sütunlu sınav sayfaları dahil) %100 cihazında okuyup A–E şıkları, gömülü cevap anahtarı ve otomatik ders/konu tahminiyle doğrudan **Test Stüdyosu**'na ekleme (artı tekli form, toplu metin ve JSON içe aktarma).
- **Detaylı Soru Takibi:** Ders ve konu bazlı D/Y/B sayaçları, anlık Net ve Başarı % hesabı, süre, kaynak ve 5'li **Hata Nedeni** etiketi (*Bilgi, Dikkat, Süre, Yorum, Ezber*). Soru eklerken bile anında **"+ Yeni konu yaz..."** seçeneğiyle konu oluşturabilirsin.
- **Akıllı Eksik & Gedik Analizi:**
  - 0–100 **Hazırlık Endeksi** ve tahmini AGS sınav neti
  - **Konu Sağlık Isı Haritası** (Kritik, Gelişim Alanı, Tekrar Alarmı, Güçlü, Başlanmadı)
  - En acil müdahaleler, hızlı net fırsatları ve **10+ gün unutma riski** uyarıları
  - Hata türü dağılımı donut grafiği, hız analizi (sn/soru) ve **12 haftalık çalışma yoğunluğu takvimi**
- **Deneme Sınavı Takibi:** AGS/ÖABT denemelerini ders bazlı kaydet, hedef net çizgili gelişim grafiğini izle.
- **Odak & Sınav Sayacı:** Pomodoro (25/40/50 dk), AGS (110 dk), ÖABT (75 dk) ve serbest kronometre + tek dokunuşla süreyi kaydedip soru ekleme akışı.
- **Konu Notları / Yanlış Defteri:** Her konunun altında otomatik kaydedilen not alanı ve özgüven puanlama.
- **Yedekleme & Yazdırma:** JSON yedek indir/yükle, CSV soru dökümü ve iPad AirPrint / PDF uyumlu yazdırma görünümü.

## 📱 iPad'e Uygulama Gibi Nasıl Eklenir? (2 Dakika)

1. Bu klasörü GitHub'da bir repoya yükle ve repo ayarlarından **Settings → Pages → Branch: `main` / `/ (root)`** seçeneğini aç.
2. Oluşan `https://kullaniciadin.github.io/AGS/` bağlantısını iPad'inde **Safari** ile aç.
3. Sağ üstteki **Paylaş** simgesine dokun → **"Ana Ekrana Ekle"** → **Ekle**.
4. Artık adres çubuğu olmayan, **tam ekran, Koyu/Açık Mod destekli ve çevrimdışı çalışan** AGS Akademi uygulaman ana ekranında hazır!

## 💻 Bilgisayarda Doğrudan Açma

Herhangi bir derleme/kurulum (Node.js vb.) gerektirmez: `index.html` dosyasını çift tıklayarak doğrudan tarayıcında açabilirsin. Tüm veriler cihazında `localStorage` üzerinde güvenle saklanır.

