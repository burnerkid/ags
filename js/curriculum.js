(function () {
  window.AGS = window.AGS || {};

  const ERROR_TAGS = [
    {
      id: 'bilgi',
      label: 'Bilgi Eksikliği',
      short: 'Bilgi',
      color: '#EF4444',
      advice: 'Önce konu özetini çıkar, kavram haritasıyla temel ilişkileri kur ve hemen ardından 20 temel seviye soru çöz.'
    },
    {
      id: 'dikkat',
      label: 'Dikkat Hatası',
      short: 'Dikkat',
      color: '#F59E0B',
      advice: 'Soru kökündeki olumsuz ifadeleri (değildir, olamaz, yanlıştır) daire içine al ve şıkların tamamını okumadan işaretleme.'
    },
    {
      id: 'sure',
      label: 'Süre Yetmedi',
      short: 'Süre',
      color: '#8B5CF6',
      advice: 'Turlama tekniği kullan: 75 saniyeyi aşan soruları işaretleyip geç. Günlük süreli mini bloklar (20 soru / 22 dk) uygula.'
    },
    {
      id: 'yorum',
      label: 'Yorum / Soru Kökü',
      short: 'Yorum',
      color: '#0EA5E9',
      advice: 'Yanlış yaptığın sorularda kendi yorumunla ÖSYM mantığı arasındaki farkı tek cümleyle "Yanlış Defteri"ne yaz.'
    },
    {
      id: 'ezber',
      label: 'Ezber / Unutma',
      short: 'Ezber',
      color: '#EC4899',
      advice: 'Pasif okuma yerine aktif hatırlama yap: madde numaraları, tarih ve kuramcılar için kısa soru-cevap kartları kullan (1-3-7 gün tekrarı).'
    }
  ];

  const TOPIC_STATUSES = [
    { id: 'not_started', label: 'Başlanmadı', color: '#94A3B8' },
    { id: 'learning', label: 'Konu Çalışılıyor', color: '#3B82F6' },
    { id: 'practicing', label: 'Soru Çözülüyor', color: '#8B5CF6' },
    { id: 'needs_review', label: 'Tekrar Gerekli', color: '#F59E0B' },
    { id: 'mastered', label: 'Tamamlandı', color: '#10B981' }
  ];

  const CATEGORY_TACTICS = {
    kavram: [
      'Temel kavramları kendi cümlelerinle 3-4 satırlık özet karta dönüştür.',
      'Benzer kavramları (ör. karıştırılan kuramcılar veya ilkeler) karşılaştırma tablosunda yan yana yaz.',
      'Konu bitiminde bekletmeden 25-30 çıkmış/benzer soru çözüp yanlışların gerekçesini not al.'
    ],
    uygulama: [
      'Her soru tipinde standart çözüm şablonu (tablo, şekil, vaka analizi) oluştur.',
      'Önce 10 çözümlü örnek incele, ardından süreli 20 soruluk uygulama bloğu yap.',
      'Aynı hatayı iki kez yaptığın alt başlığa dönüp sadece o tipten mini test çöz.'
    ],
    ezber: [
      'Maddeleri veya bilgileri yüksek sesle özetleyerek aktif hatırlama (kitaba bakmadan yazma) uygula.',
      'Kritik sayıları, tarihleri ve anahtar kelimeleri renkli kısa notlara böl.',
      '3. ve 7. günlerde mutlaka 15 dakikalık hızlı tekrar + 15 soruluk pekiştirme yap.'
    ],
    hiz: [
      'Çözüme kronometre ile başla; soru başına ortalama 60-80 saniye bandını hedefle.',
      'Paragraf/problem okurken gereksiz tekrar okumaları azaltmak için tek geçişte anahtar veri işaretle.',
      'Süre baskısında boş bırakma stratejini dene: %50 emin değilsen turlamaya bırak.'
    ]
  };

  function createDefaultSubjects() {
    return [
      {
        id: 'egitim',
        name: 'Eğitim Bilimleri ve Türk Millî Eğitim Sistemi',
        shortName: 'Eğitim Bilimleri',
        color: '#4F46E5',
        examQuestions: 30,
        isOabt: false,
        topics: [
          {
            id: 'eb-temeller',
            name: 'Eğitimin Tarihî, Felsefi, Toplumsal ve Ekonomik Temelleri',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 120,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Eğitim felsefesi akımlarını (Daimicilik, Esasicilik, İlerlemecilik, Yeniden Kurmacılık) amaç-öğretmen-öğrenci rolleriyle tablo halinde ezberle.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-gelisim',
            name: 'Gelişim Psikolojisi',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 220,
            priority: 'high',
            category: 'kavram',
            studyTip: 'Piaget, Vygotsky, Erikson ve Kohlberg dönemlerini vaka soruları üzerinden karşılaştırmalı çalış.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-ogrenme',
            name: 'Öğrenme Psikolojisi',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 240,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Klasik/Edimsel koşullanma ile Pekiştirme tarifeleri ve Bilgiyi İşleme Kuramını günlük sınıf örnekleriyle eşleştir.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-oyt',
            name: 'Öğretim Yöntem ve Teknikleri',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 240,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Örnek olay, altı şapka, istasyon, beyin fırtınası ve balık kılçığı gibi tekniklerin hangi beceriyi ölçtüğünü anahtar kelimelerle ayır.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-olcme',
            name: 'Eğitimde Ölçme ve Değerlendirme',
            status: 'not_started',
            confidence: 2,
            targetQuestions: 240,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Geçerlik-güvenirlik ayrımı, madde güçlük/ayırt edicilik indeksleri ve standart sapma yorumlarını her hafta 15 soruluk mini testle canlı tut.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-program',
            name: 'Program Okuryazarlığı',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 140,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Program geliştirme öğeleri (hedef, içerik, eğitim durumları, sınama durumları) ile Bloom taksonomisi basamaklarını birlikte çalış.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-rehberlik',
            name: 'Rehberlik ve Özel Eğitim',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 180,
            priority: 'high',
            category: 'kavram',
            studyTip: 'Rehberlik ilkeleri, işlevleri ve okul rehberlik hizmetleri örgütlenmesini vaka örnekleriyle pekiştir.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-sinif',
            name: 'Sınıf Yönetimi',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 120,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Sınıf yönetimi modelleri (önlemsel, gelişimsel, tepkisel, bütünsel) ve istenmeyen davranışlara müdahale sırasını netleştir.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-teknoloji',
            name: 'Eğitim ve Öğretim Teknolojileri',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 120,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Dale\'in Yaşantı Konisi, ASSURE modeli ve materyal tasarım ilkelerini görsel örnekler üzerinden tekrar et.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-tme',
            name: 'Türk Millî Eğitim Sisteminin Genel Yapısı',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 130,
            priority: 'medium',
            category: 'ezber',
            studyTip: 'Örgün ve yaygın eğitim basamakları, MEB merkez/taşra teşkilat şeması ve temel görevlerini tek sayfalık şema haline getir.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'eb-maarif',
            name: 'Türkiye Yüzyılı Maarif Modeli',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 160,
            priority: 'high',
            category: 'ezber',
            studyTip: 'Erdem-değer-eylem çerçevesi, kavramsal/alan becerileri, okuryazarlık becerileri ve sosyal-duygusal öğrenme bileşenlerini mutlaka şemalaştır.',
            notes: '',
            lastStudiedAt: null
          }
        ]
      },
      {
        id: 'sozel',
        name: 'Sözel Yetenek',
        shortName: 'Sözel Yetenek',
        color: '#0EA5E9',
        examQuestions: 15,
        isOabt: false,
        topics: [
          {
            id: 'sz-sozcuk',
            name: 'Sözcükte Anlam',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 120,
            priority: 'medium',
            category: 'hiz',
            studyTip: 'Bağlamdan anlam çıkarma ve söz sanatları/mecaz ayrımlarında cümlenin tamamını oku.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sz-cumle',
            name: 'Cümlede Anlam',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 150,
            priority: 'high',
            category: 'hiz',
            studyTip: 'Kesin yargı, örtülü anlam ve neden-sonuç/amaç-sonuç ayrımında kelimeleri abartmadan yorumla.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sz-anlatim',
            name: 'Anlatımın Oluşması',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 100,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Anlatım biçimleri ve düşünceyi geliştirme yolları için paragrafın genel amacına odaklan.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sz-paragraf',
            name: 'Paragrafta Anlam ve Yorum',
            status: 'not_started',
            confidence: 4,
            targetQuestions: 300,
            priority: 'high',
            category: 'hiz',
            studyTip: 'Her gün en az 15-20 süreli paragraf sorusu rutinini bozma. Önce soru kökünü oku, olumsuz sorularda şıklardan eleme yap.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sz-mantik',
            name: 'Sözel Mantık',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 200,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Öncülleri tek tek okuyup sabit olanları tabloya yerleştir; değişken olasılıkları iki ayrı sütunda göster. Günde 2 blok (8 soru) çöz.',
            notes: '',
            lastStudiedAt: null
          }
        ]
      },
      {
        id: 'sayisal',
        name: 'Sayısal Yetenek',
        shortName: 'Sayısal Yetenek',
        color: '#8B5CF6',
        examQuestions: 15,
        isOabt: false,
        topics: [
          {
            id: 'sy-temel',
            name: 'Temel Matematik Kavramları ve İşlemler',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 160,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Rasyonel, üslü-köklü ifadeler ve bölünebilme kurallarında işlem hatasını azaltmak için her adımı temiz yaz.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sy-oran',
            name: 'Oran-Orantı ve Yüzdeler',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 150,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Yüzde ve kâr-zarar problemlerinde "100x" yöntemini standartlaştırarak çözüm hızını artır.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sy-problemler',
            name: 'Sayı-Kesir ve Yaş Problemleri',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 220,
            priority: 'high',
            category: 'hiz',
            studyTip: 'Metni cümle cümle denkleme çevir; kesirli sorularda paydaların EKOK\'unu başlangıç değeri seç.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sy-grafik',
            name: 'Grafik ve Tablo Yorumlama',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 150,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'Daire grafiğinde açıları 360° oranında sadeleştir; eksen birimlerini ve yılları soruya başlamadan kontrol et.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sy-mantik',
            name: 'Mantıksal Muhakeme Problemleri',
            status: 'not_started',
            confidence: 2,
            targetQuestions: 180,
            priority: 'high',
            category: 'uygulama',
            studyTip: 'İlk 2 dakikada örüntüyü kur; karmaşık şartları küçük deneme değerleriyle test ederek kuralı yakala.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'sy-geometri',
            name: 'Temel Geometri ve Sayısal Akıl Yürütme',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 120,
            priority: 'medium',
            category: 'uygulama',
            studyTip: 'Özel üçgenler, alan oranları ve katlama sorularında şekil üzerine tüm verilen açıları/uzunlukları işaretleyerek başla.',
            notes: '',
            lastStudiedAt: null
          }
        ]
      },
      {
        id: 'mevzuat',
        name: 'Mevzuat',
        shortName: 'Mevzuat',
        color: '#F59E0B',
        examQuestions: 8,
        isOabt: false,
        topics: [
          {
            id: 'mv-anayasa',
            name: '2709 Sayılı T.C. Anayasası',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 140,
            priority: 'high',
            category: 'ezber',
            studyTip: 'Temel hak ve ödevler, yasama-yürütme-yargı sayıları ve görev sürelerini tek sayfalık karşılaştırma tablosuna al.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'mv-insan',
            name: 'İnsan Hakları Hukuku',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 90,
            priority: 'medium',
            category: 'ezber',
            studyTip: 'Temel uluslararası sözleşmeler ve AİHM başvuru şartlarını madde özetleriyle çalış.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'mv-1739',
            name: '1739 Sayılı Millî Eğitim Temel Kanunu',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 130,
            priority: 'high',
            category: 'ezber',
            studyTip: 'Türk Millî Eğitiminin 14 temel ilkesini örnek durumlarla eşleştirerek çalış; en sık buradan soru gelir.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'mv-222',
            name: '222 Sayılı İlköğretim ve Eğitim Kanunu',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 100,
            priority: 'medium',
            category: 'ezber',
            studyTip: 'Zorunlu öğrenim çağı, gelir kaynakları, para cezaları ve tatil/ders yılı sayılarını mini kartlara yaz.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'mv-7528',
            name: '7528 Sayılı Öğretmenlik Mesleği Kanunu',
            status: 'not_started',
            confidence: 2,
            targetQuestions: 130,
            priority: 'high',
            category: 'ezber',
            studyTip: 'Güncel kanun olduğu için özellikle Millî Eğitim Akademisi, hazırlık eğitimi, kariyer basamakları ve disiplin maddelerini madde madde tekrar et.',
            notes: '',
            lastStudiedAt: null
          }
        ]
      },
      {
        id: 'tarih',
        name: 'Tarih',
        shortName: 'Tarih',
        color: '#EF4444',
        examQuestions: 6,
        isOabt: false,
        topics: [
          {
            id: 'tr-oncesi',
            name: 'Osmanlı Öncesi Türk Devletleri Tarihi',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 90,
            priority: 'medium',
            category: 'ezber',
            studyTip: 'Devlet teşkilatı, kültür-uygarlık kavramları (kut, kurultay, ikta, divan) üzerine odaklan.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'tr-osmanli',
            name: 'Osmanlı Tarihi (Kuruluş, Yükselme, Dağılma)',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 120,
            priority: 'high',
            category: 'ezber',
            studyTip: 'Islahat fermanları, meşrutiyet süreçleri ve kültür-uygarlık kavramlarını kronolojik şeritle çalış.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'tr-milli',
            name: 'Millî Mücadele ve Kurtuluş Savaşı',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 110,
            priority: 'high',
            category: 'kavram',
            studyTip: 'Genelge-kongre kronolojisi, cepheler ve yapılan antlaşmaların sonuçlarını neden-sonuç zinciriyle öğren.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'tr-inkilap',
            name: 'Atatürk İlkeleri ve İnkılap Tarihi',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 100,
            priority: 'high',
            category: 'kavram',
            studyTip: 'İnkılapların hangi Atatürk ilkesiyle doğrudan ilişkili olduğunu anahtar kelime eşleştirmeleriyle tekrar et.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'tr-cagdas',
            name: 'Çağdaş Türk ve Dünya Tarihi',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 80,
            priority: 'medium',
            category: 'ezber',
            studyTip: 'Soğuk Savaş, Yumuşama dönemi ve Türk dış politikası kırılma olaylarını özet kartlarla tara.',
            notes: '',
            lastStudiedAt: null
          }
        ]
      },
      {
        id: 'cografya',
        name: 'Türkiye Coğrafyası',
        shortName: 'Coğrafya',
        color: '#10B981',
        examQuestions: 6,
        isOabt: false,
        topics: [
          {
            id: 'cg-konum',
            name: 'Türkiye\'nin Coğrafi Konumu ve Yer Şekilleri',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 100,
            priority: 'high',
            category: 'kavram',
            studyTip: 'Dilsiz Türkiye haritası üzerinde dağlar, ovalar, platolar, akarsular ve kıyı tiplerini işaretle.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'cg-iklim',
            name: 'Türkiye\'nin İklimi ve Bitki Örtüsü',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 90,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Sıcaklık-yağış grafiği okuma alıştırması yap; yerel rüzgârları (Kayıp Sakal) haritada konumlandır.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'cg-nufus',
            name: 'Türkiye\'de Nüfus ve Yerleşme',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 80,
            priority: 'medium',
            category: 'kavram',
            studyTip: 'Seyrek/yoğun nüfuslu alanların doğal ve beşerî nedenlerini, göç ve yerleşme tiplerini karşılaştır.',
            notes: '',
            lastStudiedAt: null
          },
          {
            id: 'cg-ekonomi',
            name: 'Türkiye\'nin Ekonomik Coğrafyası ve Kaynakları',
            status: 'not_started',
            confidence: 3,
            targetQuestions: 110,
            priority: 'high',
            category: 'ezber',
            studyTip: 'Tarım ürünleri dağılımı, madenler-enerji santralleri ve sanayi/ulaşım ağlarını harita üzerinden tekrar et.',
            notes: '',
            lastStudiedAt: null
          }
        ]
      }
    ];
  }

  const OABT_PRESETS = [
    {
      id: 'sinif',
      label: 'Sınıf Öğretmenliği',
      topics: ['Türkçe Öğretimi', 'Matematik Öğretimi', 'Fen Bilimleri Öğretimi', 'Sosyal Bilgiler Öğretimi', 'Hayat Bilgisi Öğretimi', 'İlk Okuma Yazma Öğretimi', 'Alan Eğitimi']
    },
    {
      id: 'turkce',
      label: 'Türkçe Öğretmenliği',
      topics: ['Dinleme / İzleme', 'Konuşma ve Okuma Eğitimi', 'Yazma Eğitimi', 'Dil Bilgisi ve Anlatım', 'Çocuk Edebiyatı', 'Alan Eğitimi']
    },
    {
      id: 'okuloncesi',
      label: 'Okul Öncesi Öğretmenliği',
      topics: ['Erken Çocukluk Gelişimi', 'Oyun ve Drama', 'Müzik ve Görsel Sanatlar', 'Matematik ve Fen Eğitimi', 'Özel Eğitim', 'Okul Öncesi Alan Eğitimi']
    },
    {
      id: 'pdr',
      label: 'PDR (Rehberlik)',
      topics: ['Psikolojik Danışma Kuramları', 'Kariyer Danışmanlığı', 'Grupla Psikolojik Danışma', 'Bireyi Tanıma Teknikleri', 'Kriz ve Ruh Sağlığı', 'Alan Eğitimi']
    },
    {
      id: 'ilkogr_mat',
      label: 'İlköğretim Matematik',
      topics: ['Analiz', 'Cebir', 'Geometri', 'Uygulamalı Matematik', 'Olasılık ve İstatistik', 'Alan Eğitimi']
    },
    {
      id: 'fen',
      label: 'Fen Bilimleri',
      topics: ['Fizik', 'Kimya', 'Biyoloji', 'Jeoloji ve Astronomi', 'Çevre Bilimi', 'Alan Eğitimi']
    },
    {
      id: 'ozel',
      label: 'Özel / Diğer Branş',
      topics: ['Temel Alan Konuları 1', 'Temel Alan Konuları 2', 'Uygulama ve Soru Çözümü', 'Alan Eğitimi']
    }
  ];

  window.AGS.Curriculum = {
    ERROR_TAGS,
    TOPIC_STATUSES,
    CATEGORY_TACTICS,
    OABT_PRESETS,
    createDefaultSubjects,
    getErrorTag(id) {
      return ERROR_TAGS.find((t) => t.id === id) || null;
    },
    getStatusMeta(id) {
      return TOPIC_STATUSES.find((s) => s.id === id) || TOPIC_STATUSES[0];
    }
  };
})();

