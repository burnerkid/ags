(function () {
  window.AGS = window.AGS || {};

  const DAY_NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const DAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

  const MODE_META = {
    balanced: {
      id: 'balanced',
      label: 'Dengeli Gelişim',
      desc: 'Eksik kapatma (%45), yeni konu (%30) ve aralıklı tekrar/hız (%25) dengesini kurar.'
    },
    weakness: {
      id: 'weakness',
      label: 'Eksik Kapatma Kampı',
      desc: 'En düşük başarı ve yüksek sınav ağırlıklı konulara %70 ağırlık verir.'
    },
    foundation: {
      id: 'foundation',
      label: 'Konu Bitirme (Temel)',
      desc: 'Henüz başlanmamış ve öğrenme aşamasındaki konuları sırayla eritir.'
    },
    sprint: {
      id: 'sprint',
      label: 'Deneme & Hız Sprinti',
      desc: 'Süreli branş testleri, yanlış analizi ve hız kazanımına odaklanır.'
    }
  };

  const TYPE_LABELS = {
    weakness: 'Eksik Kapatma',
    learning: 'Yeni Konu',
    review: 'Aralıklı Tekrar',
    speed: 'Hız Testi',
    mock: 'Deneme Sınavı',
    analysis: 'Yanlış Analizi'
  };

  function getMondayISO(baseISO) {
    const parts = baseISO.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const jsDay = d.getDay(); // 0=Sun..6=Sat
    const diff = (jsDay + 6) % 7;
    d.setDate(d.getDate() - diff);
    return window.AGS.Store.toISODate(d);
  }

  function pickNextTopic(pool, usedCountMap, avoidSubjectId) {
    if (!pool.length) return null;
    // Prefer different subject from previous block and least-used in this week's plan
    const sorted = pool.slice().sort((a, b) => {
      const aUsed = usedCountMap[a.subjectId + '::' + a.id] || 0;
      const bUsed = usedCountMap[b.subjectId + '::' + b.id] || 0;
      const aAvoid = a.subjectId === avoidSubjectId ? 1 : 0;
      const bAvoid = b.subjectId === avoidSubjectId ? 1 : 0;
      const scoreA = a.urgency - aUsed * 24 - aAvoid * 16;
      const scoreB = b.urgency - bUsed * 24 - bAvoid * 16;
      return scoreB - scoreA;
    });
    const chosen = sorted[0];
    const key = chosen.subjectId + '::' + chosen.id;
    usedCountMap[key] = (usedCountMap[key] || 0) + 1;
    return chosen;
  }

  function formatRationale(topic, type) {
    const parts = [];
    if (topic.solved > 0 && topic.accuracy !== null) {
      parts.push('Başarı %' + Math.round(topic.accuracy) + ' (' + topic.solved + ' soru)');
    } else {
      parts.push('Henüz soru çözülmedi');
    }
    const weight = topic.examQuestions > 0 ? topic.examQuestions + ' soru ağırlığı' : '';
    if (weight) parts.push(weight);
    if (type === 'review' && topic.daysSince !== null && topic.daysSince >= 7) {
      parts.push(topic.daysSince + ' gündür tekrar edilmedi');
    } else if (topic.dominantErrorTag) {
      const tag = window.AGS.Curriculum.getErrorTag(topic.dominantErrorTag);
      if (tag) parts.push('En sık hata: ' + tag.label);
    }
    return parts.join(' • ');
  }

  function buildBlockTactics(topic, type) {
    const base = (topic.prescription && topic.prescription.tactics) ? topic.prescription.tactics.slice() : [];
    if (type === 'weakness') {
      return [
        'İlk 20-25 dk yanlış yaptığın alt başlığın konu özetini çıkar, ardından soru çözümüne geç.',
        topic.studyTip || base[0] || 'Her yanlış sorunun gerekçesini tek cümleyle not al.',
        'Blok bitiminde çözüm doğruluğu %75\'in altındaysa konuyu "Tekrar Gerekli" olarak işaretle.'
      ];
    }
    if (type === 'learning') {
      return [
        'Videoyu/kaynağı 1.25x-1.5x hızda değil, anahtar kavramları özetleyerek sindirerek çalış.',
        topic.studyTip || 'Karşılaştırmalı mini tablo veya zihin haritası çıkar.',
        'Konu hemen bittiğinde en az 20 temel seviye soru çözüp konuyu kilitle.'
      ];
    }
    if (type === 'review') {
      return [
        'Kitaba bakmadan bildiklerini 5 dakikada kağıda dökerek aktif hatırlama yap.',
        'Kendi konu notlarını ve geçmiş yanlış defterini 10 dk tara.',
        'Süreli 15-20 soruluk karma tekrar testiyle bilgini doğrula.'
      ];
    }
    if (type === 'speed') {
      return [
        'Kronometreyi başlat; soru başına en fazla 70-80 saniye verip turlama tekniği uygula.',
        'Paragraf/problem sorularında tek okumada anahtar veri işaretle, şık elemeden işaretleme.',
        'Süre bittiğinde boş kalan soruları işaretle ve hız kaybı yaşadığın soru tipini not et.'
      ];
    }
    return base.length ? base : ['Odaklı bir blokta kronometre açarak çalış.', 'Yanlışlarını mutlaka analiz et.'];
  }

  function buildBlockTitle(topic, type) {
    if (type === 'weakness') return topic.name + ' — Eksik Kapatma';
    if (type === 'learning') return topic.name + ' — Konu + Temel Soru';
    if (type === 'review') return topic.name + ' — Hızlı Tekrar';
    if (type === 'speed') return topic.name + ' — Süreli Hız Testi';
    return topic.name;
  }

  function generateWeeklyPlan(state, analysis) {
    const cfg = state.planConfig || {};
    const mode = cfg.mode || 'balanced';
    const activeJsDays = Array.isArray(cfg.activeDays) && cfg.activeDays.length ? cfg.activeDays : [1, 2, 3, 4, 5, 6, 0];
    const dailyMinutes = clampNum(cfg.dailyMinutes, 60, 480, 180);
    const dailyQuestions = clampNum(cfg.dailyQuestions, 20, 300, 100);
    const focusIds = Array.isArray(cfg.focusSubjectIds) ? cfg.focusSubjectIds : [];
    const includeWeeklyMock = Boolean(cfg.includeWeeklyMock);

    const today = window.AGS.Store.todayISO();
    const weekStart = getMondayISO(today);

    // Filter candidate topics (honor focusSubjectIds if user picked some)
    let allTopics = (analysis.topicStats || []).slice();
    if (focusIds.length > 0) {
      const focused = allTopics.filter((t) => focusIds.includes(t.subjectId));
      if (focused.length >= 4) {
        // Give focused subjects strong boost without completely starving rest
        allTopics = allTopics.map((t) => focusIds.includes(t.subjectId)
          ? Object.assign({}, t, { urgency: Math.min(100, t.urgency + 28) })
          : t);
      }
    }

    const weaknessPool = allTopics.filter((t) => t.health === 'critical' || t.health === 'needs_work');
    const learningPool = allTopics.filter((t) => t.health === 'unstarted' || t.status === 'learning');
    const reviewPool = allTopics.filter((t) => t.health === 'stale' || (t.solved > 0 && t.health !== 'critical'));
    const speedPool = allTopics.filter((t) => t.category === 'hiz' || t.subjectId === 'sozel' || t.subjectId === 'sayisal');

    const fallbackPool = allTopics.slice().sort((a, b) => b.urgency - a.urgency);
    const safePool = (p) => (p.length ? p : fallbackPool);

    // Determine daily block type templates by mode
    let typeRatios = ['weakness', 'learning', 'review'];
    if (mode === 'weakness') typeRatios = ['weakness', 'weakness', 'review'];
    else if (mode === 'foundation') typeRatios = ['learning', 'learning', 'weakness'];
    else if (mode === 'sprint') typeRatios = ['speed', 'weakness', 'review'];

    const slotNames = ['Sabah', 'Öğle', 'Akşam', 'Gece'];
    const blocksPerDay = dailyMinutes >= 220 ? 4 : dailyMinutes >= 135 ? 3 : 2;
    const usedCountMap = {};
    const days = [];

    // Find last active day (for optional weekly mock exam)
    const activePlanIndices = [];
    for (let i = 0; i < 7; i++) {
      const jsDay = (i + 1) % 7; // 0=Pzt->1, ..., 6=Paz->0
      if (activeJsDays.includes(jsDay)) activePlanIndices.push(i);
    }
    const mockDayIndex = includeWeeklyMock && activePlanIndices.length >= 2
      ? activePlanIndices[activePlanIndices.length - 1]
      : -1;

    let totalWeekMinutes = 0;
    let totalWeekQuestions = 0;

    for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
      const jsDay = (dayIndex + 1) % 7;
      const isActive = activeJsDays.includes(jsDay);
      const dateISO = window.AGS.Store.addDaysISO(weekStart, dayIndex);
      const blocks = [];

      if (isActive && dayIndex === mockDayIndex) {
        blocks.push({
          id: window.AGS.Store.uid('blk'),
          slot: 'Sabah',
          subjectId: 'egitim',
          topicId: '',
          type: 'mock',
          title: 'AGS Genel Denemesi (80 Soru / 110 Dk)',
          minutes: 110,
          targetQuestions: 80,
          rationale: 'Gerçek sınav simülasyonu: zaman yönetimi ve tüm derslerin genel nabzını ölç.',
          tactics: [
            'Gerçek sınav saati gibi sessiz ortamda, tek oturuşta ve telefonsuz uygula.',
            'Turlama tekniğiyle Sayısal/Sözel Mantık sorularında 90 saniyeyi aşma.',
            'Bitiminde Denemeler sekmesine ders bazlı D/Y/B sonuçlarını hemen kaydet.'
          ],
          completed: false,
          completedAt: null
        });
        blocks.push({
          id: window.AGS.Store.uid('blk'),
          slot: 'Öğle',
          subjectId: 'egitim',
          topicId: '',
          type: 'analysis',
          title: 'Deneme Yanlış & Boş Analizi',
          minutes: 45,
          targetQuestions: 0,
          rationale: 'Denemenin gerçek kazancı çözdüğün değil, analiz ettiğin yanlış sorulardır.',
          tactics: [
            'Tüm yanlış ve boşları 5 etiketten (Bilgi/Dikkat/Süre/Yorum/Ezber) biriyle sınıflandır.',
            'En çok hata gelen 2 konuyu "Tekrar Gerekli" durumuna alıp gelecek hafta planına taşı.',
            'Yanlış defterine en kritik 5 çıkarımı kısa cümlelerle ekle.'
          ],
          completed: false,
          completedAt: null
        });
        const rTopic = pickNextTopic(safePool(reviewPool), usedCountMap, null);
        if (rTopic) {
          blocks.push({
            id: window.AGS.Store.uid('blk'),
            slot: 'Akşam',
            subjectId: rTopic.subjectId,
            topicId: rTopic.id,
            type: 'review',
            title: buildBlockTitle(rTopic, 'review'),
            minutes: 30,
            targetQuestions: 15,
            rationale: 'Deneme sonrası hafif tempo pekiştirme • ' + formatRationale(rTopic, 'review'),
            tactics: buildBlockTactics(rTopic, 'review'),
            completed: false,
            completedAt: null
          });
        }
      } else if (isActive) {
        const minPerBlock = Math.round(dailyMinutes / blocksPerDay);
        const qPerBlock = Math.round(dailyQuestions / blocksPerDay);
        let prevSubjectId = null;

        for (let b = 0; b < blocksPerDay; b++) {
          let type = typeRatios[(dayIndex + b) % typeRatios.length];
          if (b === blocksPerDay - 1 && mode === 'sprint') type = 'speed';

          let pool;
          if (type === 'weakness') pool = safePool(weaknessPool);
          else if (type === 'learning') pool = safePool(learningPool);
          else if (type === 'speed') pool = safePool(speedPool);
          else pool = safePool(reviewPool);

          const topic = pickNextTopic(pool, usedCountMap, prevSubjectId);
          if (!topic) continue;
          prevSubjectId = topic.subjectId;

          const bMin = b === 0 ? minPerBlock + 5 : (b === blocksPerDay - 1 ? Math.max(25, dailyMinutes - minPerBlock * (blocksPerDay - 1) - 5) : minPerBlock);
          const bQ = type === 'learning' ? Math.max(15, Math.round(qPerBlock * 0.8)) : (type === 'speed' ? Math.round(qPerBlock * 1.15) : qPerBlock);

          blocks.push({
            id: window.AGS.Store.uid('blk'),
            slot: slotNames[b] || 'Akşam',
            subjectId: topic.subjectId,
            topicId: topic.id,
            type,
            title: buildBlockTitle(topic, type),
            minutes: bMin,
            targetQuestions: bQ,
            rationale: formatRationale(topic, type),
            tactics: buildBlockTactics(topic, type),
            completed: false,
            completedAt: null
          });
        }
      }

      days.push({
        dayIndex,
        label: DAY_NAMES[dayIndex],
        shortLabel: DAY_SHORT[dayIndex],
        date: dateISO,
        isRestDay: !isActive,
        blocks
      });

      blocks.forEach((blk) => {
        totalWeekMinutes += blk.minutes;
        totalWeekQuestions += blk.targetQuestions;
      });
    }

    // Build personalized coach summary
    const topWeak = (analysis.urgentFixes || []).slice(0, 2).map((t) => t.name);
    const topErr = (analysis.errorProfile || []).find((e) => e.count > 0);
    const hours = (totalWeekMinutes / 60).toFixed(1).replace('.', ',');
    const modeInfo = MODE_META[mode] || MODE_META.balanced;

    let coachNote = 'Bu hafta ' + modeInfo.label + ' modunda toplam ~' + hours + ' saat ve ' + totalWeekQuestions + ' soru hedefliyoruz. ';
    if (topWeak.length) {
      coachNote += 'Öncelikli müdahale odakların: ' + topWeak.join(' ve ') + '. ';
    } else {
      coachNote += 'Henüz yeterli soru verisi olmadığı için sınav ağırlığı en yüksek Eğitim Bilimleri ve Yetenek konularıyla dengeli bir temel kuruldu. ';
    }
    if (topErr) {
      coachNote += 'En sık hata nedenin "' + topErr.label + '" olduğu için blok taktikleri bunu azaltmaya göre ayarlandı.';
    }

    return {
      generatedAt: new Date().toISOString(),
      weekStart,
      mode,
      summary: {
        activeDaysCount: activePlanIndices.length,
        totalMinutes: totalWeekMinutes,
        totalQuestions: totalWeekQuestions,
        totalBlocks: days.reduce((a, d) => a + d.blocks.length, 0)
      },
      coachNote,
      days
    };
  }

  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  window.AGS.Planner = {
    DAY_NAMES,
    DAY_SHORT,
    MODE_META,
    TYPE_LABELS,
    getMondayISO,
    generateWeeklyPlan
  };
})();

