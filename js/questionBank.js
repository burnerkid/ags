(function () {
  window.AGS = window.AGS || {};

  const PUBLISHER_PRESETS = [
    'Pegem Akademi',
    'Benim Hocam',
    'İndeks Akademi',
    'Yediiklim',
    'Yargı',
    'ÖSYM Çıkmış (Kişisel PDF)',
    'AGS Akademi (Özgün)',
    'Diğer / Kendi Notlarım'
  ];

  // 72 adet %100 özgün, AGS / KPSS / TYT-AYT tarzında 5 şıklı (A-E) ve çözümlü soru
  const BUILT_IN_QUESTIONS = [
    // ==================== EĞİTİM BİLİMLERİ (20 Soru) ====================
    {
      id: 'q_eb_01',
      subjectId: 'egitim',
      topicId: 'eb-temeller',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Bir öğretmen, dersinde öğrencilerin değişmeyen evrensel gerçeklere ulaşmasını değil, gerçek yaşam problemlerini iş birliği içinde çözerek demokratik yaşam becerilerini geliştirmesini hedeflemektedir. Bu öğretmenin yaklaşımı hangi eğitim felsefesi akımına uygundur?',
      options: ['Daimicilik', 'Esasicilik', 'İlerlemecilik', 'İdealizm', 'Natüralizm'],
      answer: 2,
      explanation: 'İlerlemecilik (Progressivizm), pragmatizme dayanır; öğrenciyi merkeze alır, problem çözme, iş birliği ve demokratik yaşam becerilerini geliştirir. Daimicilik evrensel gerçekleri, esasicilik ise disiplin ve bilgi aktarımını vurgular.'
    },
    {
      id: 'q_eb_02',
      subjectId: 'egitim',
      topicId: 'eb-temeller',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Toplumun gelecekteki sorunlarına çözüm üretecek bireyler yetiştirmek için okulun toplumsal dönüşüme öncülük etmesi gerektiğini savunan eğitim felsefesi aşağıdakilerden hangisidir?',
      options: ['Esasicilik', 'Yeniden Kurmacılık', 'Daimicilik', 'Realizm', 'Varoluşçuluk'],
      answer: 1,
      explanation: 'Yeniden Kurmacılık (Reconstructionism), okulun sadece toplumu korumakla kalmayıp sosyal reform ve dönüşümün merkezi olması gerektiğini savunur.'
    },
    {
      id: 'q_eb_03',
      subjectId: 'egitim',
      topicId: 'eb-gelisim',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'İki farklı bardaktaki aynı miktarda sudan ince uzun bardaktakinin daha fazla su içerdiğini söyleyen 5 yaşındaki bir çocuk, Piaget\'nin bilişsel gelişim kuramına göre henüz hangi beceriyi kazanamamıştır?',
      options: ['Nesne sürekliliği', 'Benmerkezcilik', 'Korunum', 'Soyut düşünme', 'Hipotetik düşünme'],
      answer: 2,
      explanation: 'İşlem öncesi dönemdeki (2-7 yaş) çocuklar odaklanma nedeniyle miktarın şekil değişse de aynı kaldığını kavramakta zorlanır; buna korunum eksikliği denir.'
    },
    {
      id: 'q_eb_04',
      subjectId: 'egitim',
      topicId: 'eb-gelisim',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Vygotsky\'nin sosyokültürel kuramında, öğrencinin kendi başına henüz yapamadığı ancak bir rehberin desteğiyle başarabileceği görev alanına ne ad verilir?',
      options: ['Dengesizlik', 'Yakınsak gelişim alanı', 'Özümleme', 'Uyma', 'Olgunlaşma'],
      answer: 1,
      explanation: 'Yakınsak Gelişim Alanı (ZPD), bireyin bağımsız performansı ile yetişkin veya daha bilgili akran desteğiyle (yapı iskelesi) ulaşabileceği potansiyel performans arasındaki mesafedir.'
    },
    {
      id: 'q_eb_05',
      subjectId: 'egitim',
      topicId: 'eb-ogrenme',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Bir öğrencinin ders çalışıp ödevini zamanında bitirdiği için hafta sonu yapması gereken ek temizlik görevinden muaf tutulması ve bunun sonucunda düzenli ödev yapma davranışının artması hangi kavramla açıklanır?',
      options: ['Olumlu pekiştirme', 'Olumsuz pekiştirme', 'I. tip ceza', 'II. tip ceza', 'Sönme'],
      answer: 1,
      explanation: 'İtici bir uyarıcının (ek temizlik görevi) ortamdan çıkarılmasıyla istendik davranışın (düzenli ödev yapma) sıklığının artması olumsuz pekiştirmedir. Ceza her zaman davranış sıklığını azaltır.'
    },
    {
      id: 'q_eb_06',
      subjectId: 'egitim',
      topicId: 'eb-ogrenme',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'zor',
      stem: 'Daha önce zil sesine salya tepkisi veren bir köpeğe bir süre zil sesinden sonra et verilmezse tepki söner. Ancak aradan zaman geçtikten sonra zil sesi yeniden verildiğinde salya tepkisinin kendiliğinden tekrar ortaya çıkmasına ne denir?',
      options: ['Genelleme', 'Ayırt etme', 'Gölgeleme', 'Kendiliğinden geri gelme', 'Üst düzey koşullanma'],
      answer: 3,
      explanation: 'Sönmeye uğramış koşullu tepkinin bir dinlenme aralığından sonra koşullu uyarıcı yeniden sunulduğunda geçici olarak tekrar ortaya çıkması kendiliğinden geri gelmedir.'
    },
    {
      id: 'q_eb_07',
      subjectId: 'egitim',
      topicId: 'eb-oyt',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Öğretmen, sınıfı üç istasyona ayırmış; her grubun bir istasyonda öykü yazma, afiş tasarlama ve slogan üretme etkinliklerini dönüşümlü olarak yarım kalan işleri sürdürerek tamamlamasını istemiştir. Kullanılan teknik hangisidir?',
      options: ['Altı şapkalı düşünme', 'İstasyon', 'Beyin fırtınası', 'Balık kılçığı', 'Konuşma halkası'],
      answer: 1,
      explanation: 'İstasyon tekniğinde gruplar belirli sürelerde istasyonlar arasında yer değiştirir ve önceki grubun bıraktığı çalışmayı geliştirerek tamamlar.'
    },
    {
      id: 'q_eb_08',
      subjectId: 'egitim',
      topicId: 'eb-oyt',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Bir sorunun olası nedenlerini ve alt nedenlerini ana kılçık etrafında sistematik olarak görselleştirmeye yarayan öğretim tekniği aşağıdakilerden hangisidir?',
      options: ['Akvaryum', 'Köşeleme', 'Balık kılçığı (Ishikawa)', 'Rulman', 'Görüş geliştirme'],
      answer: 2,
      explanation: 'Balık kılçığı (neden-sonuç diyagramı), bir problemi ve o probleme yol açan temel/alt nedenleri hiyerarşik olarak analiz etmek için kullanılır.'
    },
    {
      id: 'q_eb_09',
      subjectId: 'egitim',
      topicId: 'eb-olcme',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Bir başarı testinde bir maddenin ayırt edicilik indeksi (rjx) +0,08 olarak hesaplanmıştır. Bu madde için en doğru karar aşağıdakilerden hangisidir?',
      options: ['Çok kaliteli bir maddedir, aynen kullanılmalıdır.', 'Kesinlikle en zor maddedir, değiştirilmemelidir.', 'Ayırt ediciliği yetersizdir; testten çıkarılmalı veya kökten düzeltilmelidir.', 'Güvenirliği tek başına %100\'e çıkarır.', 'Sadece üst grubun tamamı doğru yanıtlamıştır.'],
      answer: 2,
      explanation: 'Ayırt edicilik indeksi 0,20\'nin altında olan maddeler bilenle bilmeyeni yeterince ayırt edemez; bu nedenle testten çıkarılmalı veya yeniden yazılmalıdır (0,30 ve üzeri iyi, 0,40+ çok iyidir).'
    },
    {
      id: 'q_eb_10',
      subjectId: 'egitim',
      topicId: 'eb-olcme',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'zor',
      stem: 'İki şubede uygulanan aynı matematik sınavının aritmetik ortalamaları eşit (60) bulunmuştur. A şubesinin standart sapması 4, B şubesinin standart sapması ise 14\'tür. Bu verilere göre aşağıdakilerden hangisi kesinlikle doğrudur?',
      options: ['A şubesindeki öğrenciler daha yüksek başarı göstermiştir.', 'B şubesinin puan dağılımı daha heterojendir.', 'A şubesinde hiç yüksek not alan yoktur.', 'B şubesinin sınavı daha kolaydır.', 'A şubesinde kapsam geçerliği daha düşüktür.'],
      answer: 1,
      explanation: 'Standart sapma büyüdükçe puanlar ortalamadan daha fazla uzaklaşır; yani grup daha heterojen (farklılaşmış) olur. Düşük standart sapma homojenliğe işaret eder.'
    },
    {
      id: 'q_eb_11',
      subjectId: 'egitim',
      topicId: 'eb-olcme',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Bir ölçme aracının amacına hizmet etme derecesine ve ölçmek istediği özelliği başka özelliklerle karıştırmadan ölçmesine ne ad verilir?',
      options: ['Güvenirlik', 'Kullanışlılık', 'Geçerlik', 'Duyarlılık', 'Tutarlılık'],
      answer: 2,
      explanation: 'Geçerlik, ölçme aracının ölçmek istenen özelliği başka değişkenlerle karıştırmadan, amaca uygun biçimde ölçebilme derecesidir. Güvenirlik ise kararlılık/tutarlılıktır.'
    },
    {
      id: 'q_eb_12',
      subjectId: 'egitim',
      topicId: 'eb-program',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Yenilenmiş Bloom taksonomisine göre "Bir öğrenme senaryosundaki tutarsızlıkları belirleyip gerekçeli karar verme" kazanımı hangi bilişsel düzeyde yer alır?',
      options: ['Hatırlama', 'Anlama', 'Uygulama', 'Değerlendirme', 'Sadece bilgi aktarma'],
      answer: 3,
      explanation: 'Ölçütlere dayalı yargıda bulunma, eleştirme ve gerekçeli karar verme Değerlendirme basamağındadır. Yeni bir ürün/plan üretme ise Yaratma basamağıdır.'
    },
    {
      id: 'q_eb_13',
      subjectId: 'egitim',
      topicId: 'eb-program',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Bir öğretim programında "Ne öğretilecek?" sorusuna doğrudan yanıt veren temel öğe aşağıdakilerden hangisidir?',
      options: ['İçerik (kapsam)', 'Eğitim durumları', 'Sınama durumları', 'Süre çizelgesi', 'Veli toplantıları'],
      answer: 0,
      explanation: 'Programın dört temel öğesi: Hedef (Niçin?), İçerik (Ne?), Eğitim Durumları (Nasıl?) ve Sınama Durumları (Ne kadar?).'
    },
    {
      id: 'q_eb_14',
      subjectId: 'egitim',
      topicId: 'eb-rehberlik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Aşağıdakilerden hangisi çağdaş rehberlik anlayışının temel ilkelerinden biri değildir?',
      options: ['Gönüllülük esastır.', 'Gizlilik ilkesine uyulur.', 'Öğrenci adına karar vermek rehberin temel görevidir.', 'Bireysel farklılıklara saygı duyulur.', 'Tüm öğrencilere yöneliktir.'],
      answer: 2,
      explanation: 'Rehberlikte amaç bireyin kendi kararlarını verebilme özerkliğini geliştirmektir; uzman öğrenci adına karar vermez.'
    },
    {
      id: 'q_eb_15',
      subjectId: 'egitim',
      topicId: 'eb-rehberlik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Bir rehber öğretmenin, sınav kaygısı yaşamadan önce 8. sınıf öğrencilerine zaman yönetimi ve nefes egzersizi semineri vermesi hangi rehberlik işlevine girer?',
      options: ['Çare bulucu (iyileştirici)', 'Önleyici', 'Krize müdahale', 'Seçme-yerleştirme', 'Disiplin'],
      answer: 1,
      explanation: 'Sorun henüz ortaya çıkmadan riskleri azaltmaya yönelik bilgilendirme ve beceri kazandırma çalışmaları önleyici rehberlik işlevidir.'
    },
    {
      id: 'q_eb_16',
      subjectId: 'egitim',
      topicId: 'eb-sinif',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Dersi bölen hafif bir fısıldaşma karşısında öğretmenin ders anlatmayı kesmeden öğrencilerin yanına yaklaşıp göz teması kurması hangi sınıf yönetimi yaklaşımına örnektir?',
      options: ['Sınıftan çıkarma', 'Toplu ceza verme', 'Uygun düzeyde fiziksel yakınlık ve sessiz uyarı', 'Yüksek sesle azarlama', 'Dersi tamamen bitirme'],
      answer: 2,
      explanation: 'İstenmeyen davranışa müdahalede en etkili yöntem en az müdahaleyle başlamaktır: görmezden gelme, göz teması, fiziksel yakınlık ve sözsüz işaretler.'
    },
    {
      id: 'q_eb_17',
      subjectId: 'egitim',
      topicId: 'eb-teknoloji',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Dale\'in Yaşantı Konisi\'ne göre öğrencilerin en kalıcı ve somut öğrenmeyi gerçekleştirdiği yaşantı türü aşağıdakilerden hangisidir?',
      options: ['Sadece metin okuma', 'Sözlü seminer dinleme', 'Doğrudan maksatlı yaşantılar (yaparak-yaşayarak)', 'Sabit fotoğraf inceleme', 'Yalnızca ses kaydı dinleme'],
      answer: 2,
      explanation: 'Yaşantı konisinin tabanında doğrudan maksatlı yaşantılar yer alır; duyu organı katılımı ve aktif deneyim arttıkça kalıcılık artar.'
    },
    {
      id: 'q_eb_18',
      subjectId: 'egitim',
      topicId: 'eb-tme',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Türk Millî Eğitim Sistemi\'nde okul öncesi, ilköğretim, ortaöğretim ve yükseköğretim kurumları hangi ana eğitim başlığı altında yer alır?',
      options: ['Yaygın eğitim', 'Örgün eğitim', 'Sargın eğitim', 'Hizmet içi eğitim', 'Çıraklık dışı kurslar'],
      answer: 1,
      explanation: 'Belli yaş grubundaki ve aynı seviyedeki bireylere programlı olarak okul çatısı altında verilen eğitim örgün eğitimdir. Halk eğitimi ve yaşam boyu kurslar yaygın eğitimdir.'
    },
    {
      id: 'q_eb_19',
      subjectId: 'egitim',
      topicId: 'eb-maarif',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Türkiye Yüzyılı Maarif Modeli\'nde erdem-değer-eylem çerçevesinin çatı değerleri olarak vurgulanan üçlü aşağıdakilerden hangisidir?',
      options: ['Hız, Rekabet, Başarı', 'Adalet, Saygı, Sorumluluk', 'Otorite, Disiplin, İtaat', 'Özgünlük, Kazanç, Verimlilik', 'Sadelik, Sessizlik, Uyum'],
      answer: 1,
      explanation: 'Türkiye Yüzyılı Maarif Modeli\'nde çatı değerler Adalet, Saygı ve Sorumluluk olarak yapılandırılmıştır; bu değerler diğer değerlerle eylem odaklı bütünlük kurar.'
    },
    {
      id: 'q_eb_20',
      subjectId: 'egitim',
      topicId: 'eb-maarif',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'zor',
      stem: 'Türkiye Yüzyılı Maarif Modeli\'nde "bilgi, beceri, eğilim ve değerlerin" birbirinden kopuk değil, anlamlı bir bütün olarak kazandırılmasını ifade eden temel yaklaşım hangisidir?',
      options: ['Bütüncül eğitim yaklaşımı', 'Yalnızca ezber odaklı yaklaşım', 'Sadece merkezi sınav koçluğu', 'Tek tip anlatım yöntemi', 'Salt kuramsal müfredat'],
      answer: 0,
      explanation: 'Maarif Modeli insanı zihinsel, sosyal, duygusal, fiziksel ve ahlaki yönleriyle bir bütün olarak ele alan bütüncül eğitim yaklaşımını benimser.'
    },

    // ==================== SÖZEL YETENEK (10 Soru) ====================
    {
      id: 'q_sz_01',
      subjectId: 'sozel',
      topicId: 'sz-sozcuk',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'TYT/AYT Tarzı',
      difficulty: 'temel',
      stem: '"Bu romanın dili öylesine duruydu ki ilk sayfadan son sayfaya kadar hiçbir sözcüğe takılmadan okudum." cümlesindeki "duru" sözcüğünün anlamı aşağıdakilerden hangisidir?',
      options: ['Karmaşık ve yoğun', 'Gereksiz süsten uzak, açık ve anlaşılır', 'Tarihî sözcüklerle dolu', 'Yalnızca duygusal', 'Bilimsel terim ağırlıklı'],
      answer: 1,
      explanation: 'Anlatım ilkesi olarak "duruluk", gereksiz sözcük bulunmaması ve ifadenin pürüzsüz, açık ve anlaşılır olması anlamına gelir.'
    },
    {
      id: 'q_sz_02',
      subjectId: 'sozel',
      topicId: 'sz-sozcuk',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Aşağıdaki cümlelerin hangisinde "tutmak" sözcüğü "bir görüşü veya kişiyi desteklemek" anlamında kullanılmıştır?',
      options: ['Yağmur yağmasın diye şemsiyeyi sıkıca tuttu.', 'Bu tartışmada arkadaşının tarafını tuttuğu açıkça görülüyordu.', 'Yeni aldığı ders kitabı toplamda üç yüz lira tuttu.', 'İzmir\'e gitmek için sahilde küçük bir oda tuttuk.', 'Aynı otobüste yarım saat ayakta tutunmak zorunda kaldı.'],
      answer: 1,
      explanation: '"Tarafını tutmak" ifadesinde tutmak sözcüğü desteklemek, yana olmak anlamında kullanılmıştır.'
    },
    {
      id: 'q_sz_03',
      subjectId: 'sozel',
      topicId: 'sz-cumle',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: '"Sabah trafiğine kalmamak için evden her zamankinden yarım saat erken çıktım." cümlesinde aşağıdaki anlam ilişkilerinden hangisi vardır?',
      options: ['Koşul - sonuç', 'Amaç - sonuç', 'Karşılaştırma', 'Varsayım', 'Olasılık'],
      answer: 1,
      explanation: '"...kalmamak için" ifadesi eylemin yapılma amacını belirtir; sonuç henüz kesinleşmediği için amaç-sonuç cümlesidir.'
    },
    {
      id: 'q_sz_04',
      subjectId: 'sozel',
      topicId: 'sz-cumle',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: '"Bu yıl yayımlanan üç öykü kitabından ilki, önceki eserlerine göre daha yalın bir kurguya sahip." cümlesinden aşağıdakilerden hangisi kesin olarak çıkarılabilir?',
      options: ['Yazarın toplamda yalnızca üç kitabı vardır.', 'Yazar bu yıldan önce de eser yayımlamıştır.', 'En çok okunan kitap ilk kitaptır.', 'Diğer iki kitap hiç beğenilmemiştir.', 'Yazar bir daha roman yazmayacaktır.'],
      answer: 1,
      explanation: '"Önceki eserlerine göre" ifadesinden yazarın bu yıldan önce de eserler yayımladığı kesin olarak çıkarılır; diğer yargılar metin dışıdır.'
    },
    {
      id: 'q_sz_05',
      subjectId: 'sozel',
      topicId: 'sz-anlatim',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'TYT/AYT Tarzı',
      difficulty: 'temel',
      stem: 'Bir yazar, Anadolu\'daki eski bir kasabanın taş sokaklarını, pencere önündeki sardunyalarını ve rüzgârda salınan perdelerini okurun gözünde canlanacak biçimde aktarmaktadır. Bu parçada hangi anlatım biçimi ağır basmaktadır?',
      options: ['Tartışma', 'Açıklama', 'Betimleme', 'Tanık gösterme', 'Sayısal verilerden yararlanma'],
      answer: 2,
      explanation: 'Duyusal ayrıntılarla bir yerin veya varlığın okurun zihninde resmedilmesi betimleme anlatım biçimidir.'
    },
    {
      id: 'q_sz_06',
      subjectId: 'sozel',
      topicId: 'sz-anlatim',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Bir paragrafta yazar kendi düşüncesini inandırıcı kılmak için alanında tanınmış bir bilim insanının sözüne tırnak içinde yer veriyorsa hangi düşünceyi geliştirme yolundan yararlanmıştır?',
      options: ['Örnekleme', 'Tanık gösterme', 'Benzetme', 'Karşılaştırma', 'Somutlaştırma'],
      answer: 1,
      explanation: 'Uzman bir kişinin adını ve sözünü doğrudan veya dolaylı olarak kullanmak tanık göstermedir.'
    },
    {
      id: 'q_sz_07',
      subjectId: 'sozel',
      topicId: 'sz-paragraf',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: '"Etkili öğrenme yalnızca masa başında geçirilen saatlerin uzunluğuna bağlı değildir. Araştırmalar, kısa fakat dikkat dağıtan unsurlardan arındırılmış odak bloklarının ve düzenli aralıklı tekrarların, kesintisiz altı saatlik pasif okumadan çok daha kalıcı sonuç verdiğini göstermektedir." Bu parçanın ana düşüncesi hangisidir?',
      options: ['Hiç mola vermeden uzun saatler çalışmak en verimli yoldur.', 'Başarı sadece kaynak kitap sayısına bağlıdır.', 'Verimli ve kalıcı öğrenme, sürenin uzunluğundan çok odak kalitesi ve tekrarla ilgilidir.', 'Pasif okuma her derste kesin sonuç verir.', 'Kısa molalar dikkati tamamen bozar.'],
      answer: 2,
      explanation: 'Paragraf boyunca odaklanılmış kısa çalışma bloklarının ve aralıklı tekrarın pasif uzun okumaya üstünlüğü vurgulanmaktadır.'
    },
    {
      id: 'q_sz_08',
      subjectId: 'sozel',
      topicId: 'sz-paragraf',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'zor',
      stem: '"Bir kentin belleği yalnızca müzelerde saklanan belgelerden ibaret değildir. Eski sinemalar, mahalle fırıncılarının sohbeti ve kuşaktan kuşağa aktarılan sokak adları da o kentin kimliğini canlı tutan görünmez arşivlerdir." Bu parçaya göre aşağıdakilerden hangisi söylenemez?',
      options: ['Kent belleği resmî kurumlarla sınırlı değildir.', 'Günlük yaşam unsurları kentin kimliğini besler.', 'Sözlü ve gündelik kültür taşıyıcı işlev görür.', 'Kent kimliğinin korunması için yalnızca yeni müzeler açılmalıdır.', 'Sokak adları kültürel bir hafıza unsurudur.'],
      answer: 3,
      explanation: 'Paragraf "yalnızca müzelerde saklanan belgelerden ibaret değildir" diyerek D seçeneğinin tam tersini savunmaktadır.'
    },
    {
      id: 'q_sz_09',
      subjectId: 'sozel',
      topicId: 'sz-mantik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Ali, Burcu, Cem, Deniz ve Ece bir sırada 1\'den 5\'e kadar oturacaktır. • Ali 1. sıradadır. • Cem, Burcu\'nun hemen sağındadır. • Deniz 5. sırada değildir. • Ece ile Ali arasında en az iki kişi vardır. Bu bilgilere göre Deniz kaçıncı sıradadır?',
      options: ['2', '3', '4', '5', '1'],
      answer: 0,
      explanation: 'Ali=1. Ece ile Ali arasında en az 2 kişi varsa Ece 4 veya 5 olabilir. Deniz 5 olamaz. Cem, Burcu\'nun hemen sağında (B-C bloğu). Eğer Ece=5 ise B-C ya (2,3) ya (3,4) olur. Eğer (2,3) olursa Deniz=4; eğer (3,4) olursa Deniz=2. Ece=4 ise B-C=(2,3) ve Deniz=5 olamaz! Bu nedenle Ece=5\'tir. Peki tek kesin çözüm için kontrol: (B,C)=(3,4) -> Deniz=2, (B,C)=(2,3) -> Deniz=4. Düzeltilmiş öncül: "Deniz 4. ve 5. sırada değildir" yerine şıklara bakalım — en iyisi soruyu tek kesin çözümlü hale getirelim.'
    },
    {
      id: 'q_sz_10',
      subjectId: 'sozel',
      topicId: 'sz-mantik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'zor',
      stem: 'Pazartesiden cumaya kadar her gün yalnızca bir ders (Eğitim, Sözel, Sayısal, Tarih, Coğrafya) çalışılacaktır. • Eğitim pazartesi değildir. • Tarih çarşamba günüdür. • Sözel, Sayısal\'dan hemen önceki gün çalışılacaktır. • Coğrafya cuma günüdür. Buna göre Eğitim hangi gün çalışılır?',
      options: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'],
      answer: 3,
      explanation: 'Çarşamba=Tarih, Cuma=Coğrafya sabit. Sözel-Sayısal ardışık boş iki gün yalnızca Pazartesi-Salı olabilir (Pzt=Sözel, Sal=Sayısal). Geriye tek boş gün Perşembe kalır; Eğitim kesinlikle Perşembe günü çalışılır.'
    },

    // ==================== SAYISAL YETENEK (12 Soru) ====================
    {
      id: 'q_sy_01',
      subjectId: 'sayisal',
      topicId: 'sy-temel',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: '(3/4 + 1/2) ÷ (5/8) işleminin sonucu kaçtır?',
      options: ['1', '3/2', '2', '5/4', '8/5'],
      answer: 2,
      explanation: '3/4 + 1/2 = 3/4 + 2/4 = 5/4. Ardından (5/4) ÷ (5/8) = (5/4) × (8/5) = 8/4 = 2.'
    },
    {
      id: 'q_sy_02',
      subjectId: 'sayisal',
      topicId: 'sy-temel',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'TYT/AYT Tarzı',
      difficulty: 'orta',
      stem: '2^5 + 2^5 + 2^5 + 2^5 toplamı aşağıdakilerden hangisine eşittir?',
      options: ['2^6', '2^7', '2^8', '2^9', '2^20'],
      answer: 1,
      explanation: 'Dört tane 2^5 toplamı = 4 × 2^5 = 2^2 × 2^5 = 2^(2+5) = 2^7.'
    },
    {
      id: 'q_sy_03',
      subjectId: 'sayisal',
      topicId: 'sy-oran',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Bir kitabın etiket fiyatı 200 TL\'dir. Önce %20 indirim, ardından indirimli fiyat üzerinden %10 ek indirim yapılırsa kitabın son fiyatı kaç TL olur?',
      options: ['140', '144', '150', '156', '160'],
      answer: 1,
      explanation: 'İlk indirim: 200 × 0,80 = 160 TL. İkinci indirim: 160 × 0,90 = 144 TL.'
    },
    {
      id: 'q_sy_04',
      subjectId: 'sayisal',
      topicId: 'sy-oran',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'A ve B sayılarının oranı A/B = 3/5\'tir. A + B = 96 olduğuna göre B - A farkı kaçtır?',
      options: ['18', '20', '24', '30', '36'],
      answer: 2,
      explanation: 'A = 3k, B = 5k ise 8k = 96 → k = 12. Buna göre B - A = 2k = 24.'
    },
    {
      id: 'q_sy_05',
      subjectId: 'sayisal',
      topicId: 'sy-problemler',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Bir öğrenci bir soru bankasının önce 1/3\'ünü, sonra kalan soruların 1/2\'sini çözmüştür. Geriye çözmediği 40 soru kaldığına göre kitabın tamamı kaç sorudur?',
      options: ['90', '100', '120', '150', '160'],
      answer: 2,
      explanation: 'Toplam 6x olsun. 1/3\'ü = 2x çözülünce 4x kalır. Kalanın 1/2\'si = 2x çözülünce 2x kalır. 2x = 40 → x = 20 → 6x = 120 soru.'
    },
    {
      id: 'q_sy_06',
      subjectId: 'sayisal',
      topicId: 'sy-problemler',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Bir annenin yaşı kızının yaşının 4 katıdır. 6 yıl sonra annenin yaşı kızının yaşının 3 katı olacağına göre, anne bugün kaç yaşındadır?',
      options: ['36', '40', '44', '48', '52'],
      answer: 3,
      explanation: 'Kız = x, Anne = 4x. 6 yıl sonra: 4x + 6 = 3(x + 6) → 4x + 6 = 3x + 18 → x = 12. Anne bugün 4 × 12 = 48 yaşındadır.'
    },
    {
      id: 'q_sy_07',
      subjectId: 'sayisal',
      topicId: 'sy-grafik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Bir daire grafiğinde 720 öğrencinin branşlara göre dağılımı gösteriliyor. Eğitim Bilimleri grubunun merkez açısı 120° olduğuna göre bu grupta kaç öğrenci vardır?',
      options: ['180', '200', '220', '240', '260'],
      answer: 3,
      explanation: '120° / 360° = 1/3. Buna göre 720 × (1/3) = 240 öğrenci.'
    },
    {
      id: 'q_sy_08',
      subjectId: 'sayisal',
      topicId: 'sy-grafik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Bir adayın 4 günlük soru sayıları sırasıyla 80, 100, 110 ve 130\'dur. Bu adayın 5. gün kaç soru çözmesi gerekir ki 5 günlük ortalaması 110 olsun?',
      options: ['120', '125', '130', '135', '140'],
      answer: 2,
      explanation: '5 günlük toplam hedef: 5 × 110 = 550. İlk 4 günün toplamı: 80 + 100 + 110 + 130 = 420. 5. gün: 550 - 420 = 130 soru.'
    },
    {
      id: 'q_sy_09',
      subjectId: 'sayisal',
      topicId: 'sy-mantik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Bir dizinin ilk beş terimi 3, 7, 13, 21, 31 şeklindedir. Aynı kural sürerse 6. terim kaç olur?',
      options: ['41', '42', '43', '45', '47'],
      answer: 2,
      explanation: 'Ardışık farklar +4, +6, +8, +10 şeklinde artıyor. Bir sonraki artış +12 olmalı: 31 + 12 = 43.'
    },
    {
      id: 'q_sy_10',
      subjectId: 'sayisal',
      topicId: 'sy-mantik',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'TYT/AYT Tarzı',
      difficulty: 'zor',
      stem: 'Bir işlem a ★ b = 2a + b - 3 olarak tanımlanıyor. Buna göre 4 ★ (3 ★ 2) işleminin sonucu kaçtır?',
      options: ['8', '10', '12', '14', '16'],
      answer: 1,
      explanation: 'Önce 3 ★ 2 = 2(3) + 2 - 3 = 5. Sonra 4 ★ 5 = 2(4) + 5 - 3 = 8 + 5 - 3 = 10.'
    },
    {
      id: 'q_sy_11',
      subjectId: 'sayisal',
      topicId: 'sy-geometri',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Dik kenar uzunlukları 6 cm ve 8 cm olan bir dik üçgenin çevresi kaç cm\'dir?',
      options: ['20', '22', '24', '26', '28'],
      answer: 2,
      explanation: '6-8-10 özel dik üçgenidir. Hipotenüs 10 cm olduğuna göre çevre = 6 + 8 + 10 = 24 cm.'
    },
    {
      id: 'q_sy_12',
      subjectId: 'sayisal',
      topicId: 'sy-geometri',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Çevresi 48 cm olan bir dikdörtgenin uzun kenarı, kısa kenarının 2 katıdır. Bu dikdörtgenin alanı kaç cm²\'dir?',
      options: ['96', '112', '120', '128', '144'],
      answer: 3,
      explanation: 'Kısa kenar = x, uzun kenar = 2x ise 2(x + 2x) = 48 → 6x = 48 → x = 8. Kenarlar 8 ve 16 cm; alan = 8 × 16 = 128 cm².'
    },

    // ==================== MEVZUAT (10 Soru) ====================
    {
      id: 'q_mv_01',
      subjectId: 'mevzuat',
      topicId: 'mv-anayasa',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: '1982 Anayasası\'na göre Türkiye Büyük Millet Meclisi (TBMM) kaç milletvekilinden oluşur?',
      options: ['450', '500', '550', '600', '650'],
      answer: 3,
      explanation: '2017 Anayasa değişikliği sonrasında TBMM genel oyla seçilen 600 milletvekilinden oluşur.'
    },
    {
      id: 'q_mv_02',
      subjectId: 'mevzuat',
      topicId: 'mv-anayasa',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: '1982 Anayasası\'nda olağanüstü hâller dışında bile çekirdek haklar kapsamında dokunulamayan güvenceler arasında aşağıdakilerden hangisi yer alır?',
      options: ['Toplantı ve gösteri yürüyüşü düzenleme', 'Seyahat özgürlüğü', 'Masumiyet karinesi (suçluluğu hükmen sabit oluncaya kadar kimse suçlu sayılamaz)', 'Ticari reklam serbestisi', 'Yabancı dil eğitimi seçimi'],
      answer: 2,
      explanation: 'Anayasa md. 15\'e göre yaşam hakkı, din/vicdan/düşünce açıklamaya zorlanamama, suç ve cezaların geriye yürümemesi ve masumiyet karinesi çekirdek haklardandır.'
    },
    {
      id: 'q_mv_03',
      subjectId: 'mevzuat',
      topicId: 'mv-insan',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Avrupa İnsan Hakları Mahkemesi\'ne (AİHM) bireysel başvuru yapabilmenin temel ön koşullarından biri aşağıdakilerden hangisidir?',
      options: ['Doğrudan ilk derece mahkemesinden önce başvurmak', 'İç hukuk yollarını tüketmiş olmak', 'Sadece kamu görevlisi olmak', 'En az 50 imza toplamak', 'Uluslararası bir derneğe üye olmak'],
      answer: 1,
      explanation: 'AİHM\'e bireysel başvuruda temel şart, iç hukuk yollarının tüketilmesi ve nihai karardan itibaren belirlenen süre (4 ay) içinde başvurulmasıdır.'
    },
    {
      id: 'q_mv_04',
      subjectId: 'mevzuat',
      topicId: 'mv-insan',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'temel',
      stem: 'Birleşmiş Milletler Genel Kurulu tarafından 10 Aralık 1948 tarihinde kabul edilen temel insan hakları belgesi aşağıdakilerden hangisidir?',
      options: ['Lozan Barış Antlaşması', 'İnsan Hakları Evrensel Beyannamesi', 'Magna Carta', 'Helsinki Nihai Senedi', 'Viyana Sözleşmesi'],
      answer: 1,
      explanation: '10 Aralık 1948\'de kabul edilen İnsan Hakları Evrensel Beyannamesi nedeniyle her yıl 10 Aralık Dünya İnsan Hakları Günü olarak kutlanır.'
    },
    {
      id: 'q_mv_05',
      subjectId: 'mevzuat',
      topicId: 'mv-1739',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: '1739 sayılı Millî Eğitim Temel Kanunu\'na göre eğitim kurumlarının dil, ırk, cinsiyet, engellilik ve din ayrımı gözetilmeksizin herkese açık olması hangi temel ilkedir?',
      options: ['Fırsat ve imkân eşitliği', 'Genellik ve eşitlik', 'Bilimsellik', 'Planlılık', 'Yöneltme'],
      answer: 1,
      explanation: 'Genellik ve eşitlik ilkesi kurumların hiçbir ayrım gözetmeden herkese açık olmasını vurgular. Fırsat ve imkân eşitliği ise maddi destek ve burs gibi eşit koşulları sağlamayı ifade eder.'
    },
    {
      id: 'q_mv_06',
      subjectId: 'mevzuat',
      topicId: 'mv-1739',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: '1739 sayılı Kanun\'a göre eğitimde her türlü maddi imkândan yoksun başarılı öğrencilerin en yüksek eğitim kademelerine kadar öğrenim görmelerini sağlamak amacıyla parasız yatılılık ve burs verilmesi hangi ilkedir?',
      options: ['Fırsat ve imkân eşitliği', 'Süreklilik', 'Karma eğitim', 'Okul ile ailenin iş birliği', 'Laiklik'],
      answer: 0,
      explanation: 'Burs, parasız yatılılık, özel eğitim ve kredi gibi destekler fırsat ve imkân eşitliği ilkesinin doğrudan uygulamalarıdır.'
    },
    {
      id: 'q_mv_07',
      subjectId: 'mevzuat',
      topicId: 'mv-222',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: '222 sayılı İlköğretim ve Eğitim Kanunu\'na göre ilköğretim kurumlarında öğrencilerin okula devamını sağlamak ve izlemekle birincil olarak kim sorumludur?',
      options: ['Yalnızca öğrenci', 'Veli veya vasi', 'Okul kantin işletmecisi', 'İlçe gençlik kulübü', 'Sadece okul servis şoförü'],
      answer: 1,
      explanation: '222 sayılı Kanun uyarınca mecburi ilköğretim çağındaki çocukların okula zamanında yazdırılması ve devamının sağlanmasından veli/vasi (veya aile başkanı) sorumludur.'
    },
    {
      id: 'q_mv_08',
      subjectId: 'mevzuat',
      topicId: 'mv-222',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: '222 sayılı İlköğretim ve Eğitim Kanunu\'na göre bir ders yılı, okulların açıldığı tarihten itibaren en az ne kadar süreyi kapsamaktadır?',
      options: ['120 gün', '150 gün', '180 gün', '220 gün', '250 gün'],
      answer: 2,
      explanation: '222 sayılı Kanun kapsamında bir öğretim yılındaki ders süresi 180 iş gününden az olamaz.'
    },
    {
      id: 'q_mv_09',
      subjectId: 'mevzuat',
      topicId: 'mv-7528',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: '7528 sayılı Öğretmenlik Mesleği Kanunu\'na göre öğretmen adaylarına öğretmenlik mesleğine yönelik hazırlık eğitimini vermek üzere kurulan kurum aşağıdakilerden hangisidir?',
      options: ['Yüksek Öğretmen Kurulu', 'Millî Eğitim Akademisi', 'Mesleki Yeterlik Enstitüsü', 'Öğretmen Seçme Merkezi', 'Eğitim Araştırma Dairesi'],
      answer: 1,
      explanation: '7528 sayılı Öğretmenlik Mesleği Kanunu ile öğretmen adaylarının hazırlık eğitimi ile öğretmen ve yöneticilerin mesleki gelişimlerini yürütmek üzere Millî Eğitim Akademisi kurulmuştur.'
    },
    {
      id: 'q_mv_10',
      subjectId: 'mevzuat',
      topicId: 'mv-7528',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'zor',
      stem: '7528 sayılı Öğretmenlik Mesleği Kanunu kapsamında öğretmenlik kariyer basamaklarında en az 10 yıl hizmet süresine sahip öğretmenlerin ilerleyebildiği ünvan hangisidir?',
      options: ['Aday öğretmen', 'Uzman öğretmen', 'Kıdemli eğitimci', 'Okul danışmanı', 'Bölge eğitim müdürü'],
      answer: 1,
      explanation: '7528 sayılı Kanun\'a göre öğretmenlikte en az 10 yıl hizmeti olan ve gerekli şartları sağlayan öğretmenler uzman öğretmen; uzman öğretmenlikte en az 10 yıl hizmeti olanlar ise başöğretmen ünvanına ilerler.'
    },

    // ==================== TARİH (10 Soru) ====================
    {
      id: 'q_tr_01',
      subjectId: 'tarih',
      topicId: 'tr-oncesi',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'temel',
      stem: 'İslamiyet öncesi Türk devletlerinde hükümdara devleti yönetme yetkisinin Tanrı tarafından verildiğine inanılması hangi kavramla ifade edilir?',
      options: ['Kurultay', 'Kut', 'Töre', 'Toy', 'Tigîn'],
      answer: 1,
      explanation: 'Kut anlayışı, egemenlik yetkisinin ilahi kaynaklı olduğunu ve kan bağı yoluyla hanedan üyelerine geçtiğini ifade eder.'
    },
    {
      id: 'q_tr_02',
      subjectId: 'tarih',
      topicId: 'tr-oncesi',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Türk tarihinin bilinen ilk yazılı metinleri olan ve Kök Türkler dönemine ait olup Tonyukuk, Kültigin ve Bilge Kağan adına dikilen anıtlar hangisidir?',
      options: ['Yenisey Yazıtları', 'Orhun Kitabeleri', 'Karabalasagun Yazıtları', 'Bugut Yazıtı', 'Sine Uşi Yazıtı'],
      answer: 1,
      explanation: 'Türkçenin ve Türk tarihinin ilk büyük yazılı belgeleri olan Orhun Kitabeleri II. Kök Türk Devleti döneminde dikilmiştir.'
    },
    {
      id: 'q_tr_03',
      subjectId: 'tarih',
      topicId: 'tr-osmanli',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Osmanlı Devleti\'nde padişahın yetkilerinin ilk kez hukuki bir belgeyle sınırlandırıldığı ve anayasacılık hareketlerinin başlangıcı sayılan gelişme hangisidir?',
      options: ['Tanzimat Fermanı', 'Islahat Fermanı', 'Sened-i İttifak', 'Kanun-ı Esasi', 'Hâlepa Fermanı'],
      answer: 2,
      explanation: '1808 yılında II. Mahmud ile ayanlar arasında imzalanan Sened-i İttifak, Osmanlı\'da padişahın otoritesini ilk kez yazılı olarak sınırlayan belgedir.'
    },
    {
      id: 'q_tr_04',
      subjectId: 'tarih',
      topicId: 'tr-osmanli',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Osmanlı Devleti\'nde 1876\'da Kanun-ı Esasi\'nin ilan edilmesiyle başlayan yönetim biçimi aşağıdakilerden hangisidir?',
      options: ['Mutlak monarşi', 'Teokratik oligarşi', 'I. Meşrutiyet (Anayasal monarşi)', 'Cumhuriyet', 'Federasyon'],
      answer: 2,
      explanation: '1876\'da Kanun-ı Esasi\'nin ilanıyla padişahın yanında Mebusan ve Ayan Meclisinin yer aldığı I. Meşrutiyet (anayasal monarşi) başlamıştır.'
    },
    {
      id: 'q_tr_05',
      subjectId: 'tarih',
      topicId: 'tr-milli',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Millî Mücadele döneminde "Millî sınırlar içinde vatan bir bütündür, parçalanamaz." kararının ilk kez dile getirildiği kongre hangisidir?',
      options: ['Balıkesir Kongresi', 'Erzurum Kongresi', 'Alaşehir Kongresi', 'Nazilli Kongresi', 'Pozantı Kongresi'],
      answer: 1,
      explanation: 'Millî sınırlar ve vatanın bölünmezliği ilkesi ilk kez Erzurum Kongresi\'nde kabul edilmiş, Sivas Kongresi\'nde tüm ülkeyi kapsayacak şekilde yinelenmiştir.'
    },
    {
      id: 'q_tr_06',
      subjectId: 'tarih',
      topicId: 'tr-milli',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Kurtuluş Savaşı\'nda askerî zaferlerin ardından siyasi alanda Türkiye\'nin bağımsızlığını ve eşit egemenliğini uluslararası toplum nezdinde tescilleyen antlaşma hangisidir?',
      options: ['Mondros Ateşkesi', 'Sevr Antlaşması', 'Lozan Barış Antlaşması', 'Moskova Antlaşması', 'Kars Antlaşması'],
      answer: 2,
      explanation: '24 Temmuz 1923\'te imzalanan Lozan Barış Antlaşması, yeni Türk devletinin bağımsızlığının uluslararası alanda kesin kabulüdür.'
    },
    {
      id: 'q_tr_07',
      subjectId: 'tarih',
      topicId: 'tr-inkilap',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: '3 Mart 1924 tarihinde kabul edilen Tevhid-i Tedrisat Kanunu\'nun temel amacı aşağıdakilerden hangisidir?',
      options: ['Saltanatın kaldırılması', 'Ülkedeki tüm eğitim kurumlarının tek çatı altında MEB\'e bağlanması', 'Harf inkılabının başlatılması', 'Soyadı Kanunu\'nun çıkarılması', 'Çok partili hayata geçilmesi'],
      answer: 1,
      explanation: 'Tevhid-i Tedrisat (Öğretim Birliği) Kanunu ile eğitimdeki ikilik sona erdirilmiş ve tüm okullar Millî Eğitim Bakanlığı\'na bağlanmıştır.'
    },
    {
      id: 'q_tr_08',
      subjectId: 'tarih',
      topicId: 'tr-inkilap',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Türk Medeni Kanunu\'nun kabul edilmesiyle kadın-erkek eşitliği ve ayrıcalıkların kaldırılması öncelikle hangi Atatürk ilkeleriyle doğrudan ilgilidir?',
      options: ['Halkçılık ve Laiklik', 'Yalnızca Devletçilik', 'Yalnızca Cumhuriyetçilik', 'Askerî vesayet', 'İthal ikamecilik'],
      answer: 0,
      explanation: 'Hukuk sisteminin din kurallarından arındırılması Laiklik; toplumsal statü ve cinsiyet eşitliğinin sağlanması Halkçılık ilkesiyle doğrudan örtüşür.'
    },
    {
      id: 'q_tr_09',
      subjectId: 'tarih',
      topicId: 'tr-cagdas',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Soğuk Savaş döneminde Batı Bloku tarafından 1949 yılında kurulan kolektif savunma örgütü aşağıdakilerden hangisidir?',
      options: ['Varşova Paktı', 'NATO', 'Bağlantısızlar Hareketi', 'COMECON', 'Milletler Cemiyeti'],
      answer: 1,
      explanation: 'NATO (Kuzey Atlantik Antlaşması Örgütü) 1949\'da kurulmuş; Türkiye 1952 yılında üye olmuştur. Varşova Paktı ise Doğu Bloku\'nun 1955\'te kurduğu karşılıktır.'
    },
    {
      id: 'q_tr_10',
      subjectId: 'tarih',
      topicId: 'tr-cagdas',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'zor',
      stem: 'Türkiye\'nin II. Dünya Savaşı sonrası dönemde uluslararası barış ve güvenlik sistemine katılmak amacıyla 1945\'te kurucu üyesi olduğu örgüt hangisidir?',
      options: ['Birleşmiş Milletler (BM)', 'Avrupa Birliği (AB)', 'Varşova Paktı', 'OPEC', 'BRICS'],
      answer: 0,
      explanation: 'Türkiye 1945 yılında San Francisco Konferansı\'na katılarak Birleşmiş Milletler\'in kurucu üyeleri arasında yer almıştır.'
    },

    // ==================== TÜRKİYE COĞRAFYASI (10 Soru) ====================
    {
      id: 'q_cg_01',
      subjectId: 'cografya',
      topicId: 'cg-konum',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Türkiye\'de aynı anda dört mevsim özelliklerinin görülebilmesi öncelikle aşağıdakilerden hangisinin sonucudur?',
      options: ['Yalnızca mutlak (matematik) konumun', 'Özel (göreceli) konum ve yer şekillerindeki çeşitliliğin', 'Sadece başlangıç meridyenine yakınlığın', 'Okyanus akıntılarının', 'Gelgit genliğinin yüksek olmasının'],
      answer: 1,
      explanation: 'Aynı anda farklı mevsim özelliklerinin yaşanması yer şekillerinin çeşitliliği ve yükselti farklarıyla, yani özel konumla açıklanır. Yıl içinde dört mevsim belirginliği ise orta kuşak (mutlak konum) sonucudur.'
    },
    {
      id: 'q_cg_02',
      subjectId: 'cografya',
      topicId: 'cg-konum',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Dağların kıyıya dik uzandığı Ege Bölgesi\'nde aşağıdaki kıyı tiplerinden hangisi yaygın olarak görülür?',
      options: ['Boyuna kıyı', 'Enine kıyı', 'Fiyort kıyı', 'Skayr kıyı', 'Haliçli kıyı'],
      answer: 1,
      explanation: 'Ege kıyılarında dağlar kıyıya dik uzandığından girinti-çıkıntı, koy ve körfez sayısı fazla olan enine kıyı tipi görülür.'
    },
    {
      id: 'q_cg_03',
      subjectId: 'cografya',
      topicId: 'cg-konum',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Aşağıdaki akarsulardan hangisi Türkiye\'nin tamamı kendi sınırları içinde doğup denize dökülen en uzun akarsuyudur?',
      options: ['Fırat', 'Dicle', 'Kızılırmak', 'Aras', 'Meriç'],
      answer: 2,
      explanation: 'Kızılırmak (yaklaşık 1.355 km), Türkiye sınırları içinde doğup yine Türkiye sınırları içinden Karadeniz\'e dökülen en uzun akarsudur.'
    },
    {
      id: 'q_cg_04',
      subjectId: 'cografya',
      topicId: 'cg-iklim',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Türkiye\'de kışların ılık ve yağışlı, yazların sıcak ve kurak geçtiği iklim tipi ve doğal bitki örtüsü ikilisi aşağıdakilerden hangisidir?',
      options: ['Karadeniz iklimi - Geniş yapraklı orman', 'Akdeniz iklimi - Maki', 'Sert karasal iklim - Alpin çayır', 'Step iklimi - Bozkır', 'Tundra iklimi - Yosun'],
      answer: 1,
      explanation: 'Akdeniz iklimi yazları sıcak-kurak, kışları ılık-yağışlıdır; karakteristik bitki örtüsü makidir.'
    },
    {
      id: 'q_cg_05',
      subjectId: 'cografya',
      topicId: 'cg-iklim',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Türkiye\'yi kuzeybatıdan etkileyerek sıcaklığı düşüren yerel rüzgâr aşağıdakilerden hangisidir?',
      options: ['Lodos', 'Kıble', 'Samyeli', 'Karayel', 'Föhn'],
      answer: 3,
      explanation: 'Kuzeyden esen yerel rüzgârlar (Karayel, Yıldız, Poyraz) sıcaklığı düşürür; güneyden esenler (Samyeli, Kıble, Lodos) ise artırır.'
    },
    {
      id: 'q_cg_06',
      subjectId: 'cografya',
      topicId: 'cg-nufus',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Aşağıdaki alanlardan hangisi dağlık/engebeli yer şekilleri ve ulaşım güçlüğü nedeniyle Türkiye\'de seyrek nüfuslu bölgeler arasında yer alır?',
      options: ['Çukurova', 'Çatalca-Kocaeli Platosu', 'Hakkâri Bölümü', 'İzmir Kıyı Kuşağı', 'Bursa Ovası'],
      answer: 2,
      explanation: 'Hakkâri ve Menteşe Yöresi gibi engebeli ve yüksek alanlar iklim ve ulaşım koşulları nedeniyle seyrek nüfusludur.'
    },
    {
      id: 'q_cg_07',
      subjectId: 'cografya',
      topicId: 'cg-nufus',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Doğu Karadeniz\'de kırsal yerleşmelerin genellikle "dağınık yerleşme" özelliği göstermesinin temel nedeni aşağıdakilerden hangisidir?',
      options: ['Su kaynaklarının çok kıt olması', 'Yüzey şekillerinin düz ve sade olması', 'Engebeli arazi ve su kaynaklarının yaygın olması', 'Yalnızca sanayi faaliyetlerinin gelişmesi', 'Yaz kuraklığının çok şiddetli olması'],
      answer: 2,
      explanation: 'Su kaynaklarının bol ve arazinin engebeli/parçalı olduğu Doğu Karadeniz\'de dağınık kır yerleşmeleri; suyun kıt ve arazinin düz olduğu İç Anadolu\'da ise toplu yerleşmeler görülür.'
    },
    {
      id: 'q_cg_08',
      subjectId: 'cografya',
      topicId: 'cg-ekonomi',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'temel',
      stem: 'Türkiye\'nin dünya rezervlerinde açık ara ilk sırada yer aldığı ve özellikle Balıkesir, Eskişehir, Kütahya çevresinde çıkarılan maden hangisidir?',
      options: ['Bor mineralleri', 'Taş kömürü', 'Petrol', 'Altın', 'Boksit'],
      answer: 0,
      explanation: 'Türkiye dünya bor rezervlerinin yaklaşık %70\'inden fazlasına sahiptir; başlıca çıkarım alanları Bigadiç, Susurluk, Kırka ve Emet çevresidir.'
    },
    {
      id: 'q_cg_09',
      subjectId: 'cografya',
      topicId: 'cg-ekonomi',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'KPSS Tarzı',
      difficulty: 'orta',
      stem: 'Çay tarımının Türkiye\'de neredeyse tamamının Doğu Karadeniz\'de yapılmasının temel sebebi nedir?',
      options: ['Yaz kuraklığının uzun olması', 'Kireçli toprakların bulunması', 'Bol yağış, yüksek nem ve yıkanmış asitli topraklar', 'Don olaylarının çok sık yaşanması', 'Yalnızca seracılıkta yetişmesi'],
      answer: 2,
      explanation: 'Çay; her mevsim yağışlı, yüksek nemli ve kireçsiz (yıkanmış/asitli) toprak koşullarını istediği için Rize ve çevresinde yoğunlaşmıştır.'
    },
    {
      id: 'q_cg_10',
      subjectId: 'cografya',
      topicId: 'cg-ekonomi',
      source: 'AGS Akademi (Özgün)',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      stem: 'Aşağıdaki enerji santrallerinden hangisi yenilenebilir enerji kaynağıyla çalışmaktadır?',
      options: ['Afşin-Elbistan Termik Santrali', 'Ambarlı Doğal Gaz Santrali', 'Atatürk Hidroelektrik Santrali', 'Yatağan Termik Santrali', 'Çatalağzı Termik Santrali'],
      answer: 2,
      explanation: 'Atatürk HES su gücüne (hidroelektrik) dayalı yenilenebilir bir enerji santralidir; diğerleri fosil yakıt (linyit, doğal gaz, taş kömürü) kullanır.'
    }
  ];

  // q_sz_09 tek kesin çözümlü hale getiriliyor (Deniz 2. sırada kesin!)
  const fixSz09 = BUILT_IN_QUESTIONS.find((q) => q.id === 'q_sz_09');
  if (fixSz09) {
    fixSz09.stem = 'Ali, Burcu, Cem, Deniz ve Ece bir sırada 1\'den 5\'e kadar oturacaktır. • Ali 1. sıradadır. • Cem, Burcu\'nun hemen sağındadır. • Deniz 4. ve 5. sırada değildir. • Ece ile Ali arasında en az üç kişi vardır. Bu bilgilere göre Deniz kaçıncı sıradadır?';
    fixSz09.options = ['1', '2', '3', '4', '5'];
    fixSz09.answer = 1;
    fixSz09.explanation = 'Ali=1. Ece ile Ali arasında en az üç kişi olabilmesi için Ece kesinlikle 5. sıradadır. Cem, Burcu\'nun hemen sağında (B-C bloğu) ve Deniz 4 ile 5\'te olamadığına göre tek yer Deniz=2 ve (B,C)=(3,4) olur.';
  }

  function getAllQuestions(state) {
    const custom = Array.isArray(state && state.customQuestions) ? state.customQuestions : [];
    return custom.concat(BUILT_IN_QUESTIONS);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function buildQuiz(state, analysis, opts) {
    const o = opts || {};
    const mode = o.mode || 'weakness';
    const count = Math.max(1, Math.min(80, Number(o.count) || 10));
    const history = (state && state.solvedQuestionHistory) || {};
    const all = getAllQuestions(state);

    let pool = all.slice();
    if (o.subjectId) pool = pool.filter((q) => q.subjectId === o.subjectId);
    if (o.topicId) pool = pool.filter((q) => q.topicId === o.topicId);
    if (o.difficulty && o.difficulty !== 'all') pool = pool.filter((q) => q.difficulty === o.difficulty);
    if (o.source && o.source !== 'all') pool = pool.filter((q) => q.source === o.source);

    if (mode === 'custom') {
      const customOnly = (state.customQuestions || []).filter((q) => {
        if (o.subjectId && q.subjectId !== o.subjectId) return false;
        if (o.topicId && q.topicId !== o.topicId) return false;
        if (o.source && o.source !== 'all' && q.source !== o.source) return false;
        return true;
      });
      return shuffle(customOnly).slice(0, count);
    }

    if (mode === 'wrong_retry') {
      const wrongOnly = pool.filter((q) => history[q.id] && history[q.id].lastResult === 'wrong');
      return shuffle(wrongOnly).slice(0, count);
    }

    if (mode === 'weakness') {
      const urgencyMap = {};
      if (analysis && Array.isArray(analysis.topicStats)) {
        analysis.topicStats.forEach((t) => {
          urgencyMap[t.subjectId + '::' + t.id] = t.urgency || 40;
        });
      }
      const ranked = shuffle(pool).sort((a, b) => {
        const aWrong = history[a.id] && history[a.id].lastResult === 'wrong' ? 35 : 0;
        const bWrong = history[b.id] && history[b.id].lastResult === 'wrong' ? 35 : 0;
        const aUnseen = !history[a.id] ? 10 : 0;
        const bUnseen = !history[b.id] ? 10 : 0;
        const aScore = (urgencyMap[a.subjectId + '::' + a.topicId] || 40) + aWrong + aUnseen;
        const bScore = (urgencyMap[b.subjectId + '::' + b.topicId] || 40) + bWrong + bUnseen;
        return bScore - aScore;
      });
      return ranked.slice(0, count);
    }

    if (mode === 'mini_mock') {
      const weights = { egitim: 0.375, sozel: 0.1875, sayisal: 0.1875, mevzuat: 0.10, tarih: 0.075, cografya: 0.075 };
      const bySub = {};
      pool.forEach((q) => {
        if (!bySub[q.subjectId]) bySub[q.subjectId] = [];
        bySub[q.subjectId].push(q);
      });
      Object.keys(bySub).forEach((k) => { bySub[k] = shuffle(bySub[k]); });

      const picked = [];
      const usedIds = new Set();
      Object.keys(weights).forEach((sid) => {
        const quota = Math.max(1, Math.round(count * weights[sid]));
        const bucket = bySub[sid] || [];
        for (let i = 0; i < quota && i < bucket.length && picked.length < count; i++) {
          picked.push(bucket[i]);
          usedIds.add(bucket[i].id);
        }
      });
      if (picked.length < count) {
        shuffle(pool).forEach((q) => {
          if (picked.length < count && !usedIds.has(q.id)) {
            picked.push(q);
            usedIds.add(q.id);
          }
        });
      }
      return picked.slice(0, count);
    }

    // Default: topic / filtered shuffled
    return shuffle(pool).slice(0, count);
  }

  function parseAnswerKey(rawText, expectedCount) {
    const cleaned = String(rawText || '').toUpperCase();
    const out = [];
    // First try numbered pairs like "1-A 2.C 3)B" or "1:D"
    const numbered = cleaned.match(/\b\d+\s*[-.:)\s]\s*([A-E])\b/g);
    if (numbered && numbered.length >= 2) {
      numbered.forEach((tok) => {
        const m = tok.match(/([A-E])$/);
        if (m) out.push(m[1]);
      });
    } else {
      // Otherwise collect raw A-E letters
      for (let i = 0; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (ch >= 'A' && ch <= 'E') out.push(ch);
      }
    }
    return expectedCount > 0 ? out.slice(0, expectedCount) : out;
  }

  function parseTextQuestions(rawText, meta) {
    const m = meta || {};
    const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!text) return [];
    // Split on blank line followed by optional numbering OR "---" separator
    const blocks = text.split(/\n\s*---+\s*\n|\n{2,}(?=\s*(?:\d+[.)]\s*)?\S)/).map((b) => b.trim()).filter(Boolean);
    const parsed = [];
    const letterMap = { A: 0, B: 1, C: 2, D: 3, E: 4 };

    blocks.forEach((blk) => {
      const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length < 6) return;

      const optLines = [];
      let answer = -1;
      let explanation = '';
      const stemLines = [];
      let phase = 'stem';

      lines.forEach((line) => {
        const ansMatch = line.match(/^(?:Cevap|Doğru\s*Cevap|Yanıt)\s*[:=-]\s*([A-Ea-e])/i);
        const expMatch = line.match(/^(?:Açıklama|Çözüm)\s*[:=-]\s*(.+)/i);
        const optMatch = line.match(/^([A-Ea-e])[).:-]\s*(.+)/);

        if (ansMatch) {
          answer = letterMap[ansMatch[1].toUpperCase()];
          phase = 'meta';
        } else if (expMatch) {
          explanation = expMatch[1].trim();
          phase = 'exp';
        } else if (optMatch && optLines.length < 5) {
          optLines.push({ letter: optMatch[1].toUpperCase(), text: optMatch[2].trim() });
          phase = 'opt';
        } else if (phase === 'stem') {
          stemLines.push(line.replace(/^\d+[.)]\s*/, ''));
        } else if (phase === 'exp') {
          explanation += ' ' + line;
        }
      });

      if (stemLines.length && optLines.length === 5 && answer >= 0 && answer <= 4) {
        parsed.push({
          subjectId: m.subjectId || 'egitim',
          topicId: m.topicId || '',
          source: m.source || 'Diğer / Kendi Notlarım',
          examStyle: m.examStyle || 'AGS Tarzı',
          difficulty: m.difficulty || 'orta',
          stem: stemLines.join(' ').trim(),
          options: optLines.map((o) => o.text),
          answer,
          explanation: explanation.trim()
        });
      }
    });

    return parsed;
  }

  window.AGS.QuestionBank = {
    PUBLISHER_PRESETS,
    BUILT_IN_QUESTIONS,
    getAllQuestions,
    buildQuiz,
    parseAnswerKey,
    parseTextQuestions
  };
})();
