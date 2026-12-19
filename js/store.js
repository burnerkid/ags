(function () {
  window.AGS = window.AGS || {};

  const STORAGE_KEY = 'ags_akademi_state_v1';
  const listeners = new Set();

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function todayISO() {
    const d = new Date();
    return toISODate(d);
  }

  function toISODate(d) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function addDaysISO(baseISO, deltaDays) {
    const parts = baseISO.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + deltaDays);
    return toISODate(d);
  }

  function createDefaultState() {
    const examDefault = addDaysISO(todayISO(), 150);
    return {
      version: 1,
      settings: {
        userName: '',
        examDate: examDefault,
        targetNet: 65,
        dailyQuestionGoal: 100,
        dailyMinutesGoal: 180,
        wrongPenaltyDivisor: 4,
        theme: 'light',
        includeOabt: false,
        oabtBranch: ''
      },
      subjects: window.AGS.Curriculum.createDefaultSubjects(),
      questionLogs: [],
      mockExams: [],
      studySessions: [],
      planConfig: {
        mode: 'balanced',
        activeDays: [1, 2, 3, 4, 5, 6, 0], // JS getDay(): 1=Pzt ... 6=Cmt, 0=Paz
        dailyMinutes: 180,
        dailyQuestions: 100,
        focusSubjectIds: [],
        includeWeeklyMock: true
      },
      weeklyPlan: null,
      customQuestions: [],
      solvedQuestionHistory: {}
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (e) {
      return createDefaultState();
    }
  }

  function normalizeState(raw) {
    const def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;
    return {
      version: 1,
      settings: Object.assign({}, def.settings, raw.settings || {}),
      subjects: Array.isArray(raw.subjects) && raw.subjects.length ? raw.subjects : def.subjects,
      questionLogs: Array.isArray(raw.questionLogs) ? raw.questionLogs : [],
      mockExams: Array.isArray(raw.mockExams) ? raw.mockExams : [],
      studySessions: Array.isArray(raw.studySessions) ? raw.studySessions : [],
      planConfig: Object.assign({}, def.planConfig, raw.planConfig || {}),
      weeklyPlan: raw.weeklyPlan && Array.isArray(raw.weeklyPlan.days) ? raw.weeklyPlan : null,
      customQuestions: Array.isArray(raw.customQuestions) ? raw.customQuestions : [],
      solvedQuestionHistory: raw.solvedQuestionHistory && typeof raw.solvedQuestionHistory === 'object' ? raw.solvedQuestionHistory : {}
    };
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore storage quota errors gracefully
    }
  }

  function notify() {
    persist();
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (err) {
        console.error('AGS Store listener error:', err);
      }
    });
  }

  function getState() {
    return state;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function updateSettings(patch) {
    state.settings = Object.assign({}, state.settings, patch);
    notify();
  }

  function updatePlanConfig(patch) {
    state.planConfig = Object.assign({}, state.planConfig, patch);
    notify();
  }

  function setWeeklyPlan(plan) {
    state.weeklyPlan = plan;
    notify();
  }

  function getSubject(subjectId) {
    return state.subjects.find((s) => s.id === subjectId) || null;
  }

  function getTopic(subjectId, topicId) {
    const s = getSubject(subjectId);
    if (!s) return null;
    return s.topics.find((t) => t.id === topicId) || null;
  }

  function addSubject(payload) {
    const palette = ['#4F46E5', '#0EA5E9', '#8B5CF6', '#F59E0B', '#EF4444', '#10B981', '#EC4899', '#14B8A6'];
    const subject = {
      id: payload.id || uid('sub'),
      name: (payload.name || 'Yeni Ders').trim(),
      shortName: (payload.shortName || payload.name || 'Yeni').trim().slice(0, 22),
      color: payload.color || palette[state.subjects.length % palette.length],
      examQuestions: Math.max(0, Number(payload.examQuestions) || 5),
      isOabt: Boolean(payload.isOabt),
      topics: Array.isArray(payload.topics) ? payload.topics : []
    };
    state.subjects.push(subject);
    notify();
    return subject;
  }

  function updateSubject(subjectId, patch) {
    const s = getSubject(subjectId);
    if (!s) return null;
    Object.assign(s, patch);
    notify();
    return s;
  }

  function deleteSubject(subjectId) {
    state.subjects = state.subjects.filter((s) => s.id !== subjectId);
    state.questionLogs = state.questionLogs.filter((l) => l.subjectId !== subjectId);
    state.studySessions = state.studySessions.filter((se) => se.subjectId !== subjectId);
    notify();
  }

  function toggleOabtSubject(enable, branchLabel, topicNames) {
    state.settings.includeOabt = Boolean(enable);
    state.settings.oabtBranch = branchLabel || '';
    const existingIdx = state.subjects.findIndex((s) => s.isOabt);

    if (!enable) {
      if (existingIdx !== -1) {
        const removedId = state.subjects[existingIdx].id;
        state.subjects.splice(existingIdx, 1);
        state.questionLogs = state.questionLogs.filter((l) => l.subjectId !== removedId);
      }
      notify();
      return;
    }

    const title = branchLabel ? 'ÖABT — ' + branchLabel : 'ÖABT Alan Bilgisi';
    if (existingIdx !== -1) {
      state.subjects[existingIdx].name = title;
      state.subjects[existingIdx].shortName = 'ÖABT';
      if (Array.isArray(topicNames) && topicNames.length) {
        state.subjects[existingIdx].topics = topicNames.map((name) => ({
          id: uid('oabt'),
          name: name.trim(),
          status: 'not_started',
          confidence: 3,
          targetQuestions: 150,
          priority: 'high',
          category: 'kavram',
          studyTip: 'Alan bilgisi ve alan eğitimi sorularını birlikte tarayarak eksik alt başlıklarını çıkar.',
          notes: '',
          lastStudiedAt: null
        }));
      }
    } else {
      const names = Array.isArray(topicNames) && topicNames.length
        ? topicNames
        : ['Temel Alan Konuları 1', 'Temel Alan Konuları 2', 'Alan Eğitimi'];
      state.subjects.push({
        id: 'oabt',
        name: title,
        shortName: 'ÖABT',
        color: '#EC4899',
        examQuestions: 50,
        isOabt: true,
        topics: names.map((name) => ({
          id: uid('oabt'),
          name: name.trim(),
          status: 'not_started',
          confidence: 3,
          targetQuestions: 150,
          priority: 'high',
          category: 'kavram',
          studyTip: 'Alan bilgisi ve alan eğitimi sorularını birlikte tarayarak eksik alt başlıklarını çıkar.',
          notes: '',
          lastStudiedAt: null
        }))
      });
    }
    notify();
  }

  function addTopic(subjectId, payload) {
    const s = getSubject(subjectId);
    if (!s) return null;
    const topicName = (payload.name || '').trim();
    if (!topicName) return null;
    const topic = {
      id: payload.id || uid('top'),
      name: topicName,
      status: payload.status || 'not_started',
      confidence: Math.min(5, Math.max(1, Number(payload.confidence) || 3)),
      targetQuestions: Math.max(10, Number(payload.targetQuestions) || 100),
      priority: payload.priority || 'medium',
      category: payload.category || 'kavram',
      studyTip: (payload.studyTip || 'Özet çıkarıp süreli 20 soruluk bloklarla konuyu pekiştir.').trim(),
      notes: payload.notes || '',
      lastStudiedAt: null
    };
    s.topics.push(topic);
    notify();
    return topic;
  }

  function updateTopic(subjectId, topicId, patch) {
    const t = getTopic(subjectId, topicId);
    if (!t) return null;
    Object.assign(t, patch);
    notify();
    return t;
  }

  function deleteTopic(subjectId, topicId) {
    const s = getSubject(subjectId);
    if (!s) return;
    s.topics = s.topics.filter((t) => t.id !== topicId);
    state.questionLogs = state.questionLogs.filter((l) => !(l.subjectId === subjectId && l.topicId === topicId));
    notify();
  }

  function addQuestionLog(payload) {
    const correct = Math.max(0, Math.round(Number(payload.correct) || 0));
    const wrong = Math.max(0, Math.round(Number(payload.wrong) || 0));
    const blank = Math.max(0, Math.round(Number(payload.blank) || 0));
    if (correct + wrong + blank <= 0) return null;

    const log = {
      id: uid('log'),
      date: payload.date || todayISO(),
      createdAt: new Date().toISOString(),
      subjectId: payload.subjectId,
      topicId: payload.topicId || '',
      correct,
      wrong,
      blank,
      durationMin: Math.max(0, Math.round(Number(payload.durationMin) || 0)),
      source: (payload.source || '').trim(),
      errorTags: Array.isArray(payload.errorTags) ? payload.errorTags.slice() : [],
      note: (payload.note || '').trim()
    };
    state.questionLogs.unshift(log);

    const t = getTopic(log.subjectId, log.topicId);
    if (t) {
      if (!t.lastStudiedAt || log.date > t.lastStudiedAt) {
        t.lastStudiedAt = log.date;
      }
      if (t.status === 'not_started') {
        t.status = 'practicing';
      }
    }

    notify();
    return log;
  }

  function updateQuestionLog(logId, patch) {
    const idx = state.questionLogs.findIndex((l) => l.id === logId);
    if (idx === -1) return null;
    const prev = state.questionLogs[idx];
    const next = Object.assign({}, prev, patch);
    next.correct = Math.max(0, Math.round(Number(next.correct) || 0));
    next.wrong = Math.max(0, Math.round(Number(next.wrong) || 0));
    next.blank = Math.max(0, Math.round(Number(next.blank) || 0));
    next.durationMin = Math.max(0, Math.round(Number(next.durationMin) || 0));
    state.questionLogs[idx] = next;
    notify();
    return next;
  }

  function deleteQuestionLog(logId) {
    state.questionLogs = state.questionLogs.filter((l) => l.id !== logId);
    notify();
  }

  function addMockExam(payload) {
    const breakdown = Array.isArray(payload.breakdown) ? payload.breakdown.map((b) => ({
      subjectId: b.subjectId,
      correct: Math.max(0, Math.round(Number(b.correct) || 0)),
      wrong: Math.max(0, Math.round(Number(b.wrong) || 0)),
      blank: Math.max(0, Math.round(Number(b.blank) || 0))
    })) : [];
    const totalQuestions = breakdown.reduce((acc, b) => acc + b.correct + b.wrong + b.blank, 0) || Number(payload.totalQuestions) || 80;
    const exam = {
      id: uid('mock'),
      date: payload.date || todayISO(),
      title: (payload.title || 'AGS Denemesi').trim(),
      type: payload.type || 'AGS',
      durationMin: Math.max(0, Math.round(Number(payload.durationMin) || 110)),
      totalQuestions,
      breakdown,
      note: (payload.note || '').trim()
    };
    state.mockExams.push(exam);
    state.mockExams.sort((a, b) => a.date.localeCompare(b.date));
    notify();
    return exam;
  }

  function deleteMockExam(examId) {
    state.mockExams = state.mockExams.filter((m) => m.id !== examId);
    notify();
  }

  function addStudySession(payload) {
    const mins = Math.max(1, Math.round(Number(payload.minutes) || 0));
    const session = {
      id: uid('ses'),
      date: payload.date || todayISO(),
      createdAt: new Date().toISOString(),
      subjectId: payload.subjectId || '',
      topicId: payload.topicId || '',
      minutes: mins,
      mode: payload.mode || 'pomodoro'
    };
    state.studySessions.unshift(session);
    if (session.subjectId && session.topicId) {
      const t = getTopic(session.subjectId, session.topicId);
      if (t && (!t.lastStudiedAt || session.date > t.lastStudiedAt)) {
        t.lastStudiedAt = session.date;
      }
    }
    notify();
    return session;
  }

  function togglePlanBlock(dayIndex, blockId) {
    if (!state.weeklyPlan) return;
    const day = state.weeklyPlan.days.find((d) => d.dayIndex === dayIndex);
    if (!day) return;
    const block = day.blocks.find((b) => b.id === blockId);
    if (!block) return;
    block.completed = !block.completed;
    block.completedAt = block.completed ? new Date().toISOString() : null;
    notify();
  }

  function addCustomPlanBlock(dayIndex, payload) {
    if (!state.weeklyPlan) return;
    const day = state.weeklyPlan.days.find((d) => d.dayIndex === dayIndex);
    if (!day) return;
    day.blocks.push({
      id: uid('blk'),
      slot: payload.slot || 'Akşam',
      subjectId: payload.subjectId || 'egitim',
      topicId: payload.topicId || '',
      type: payload.type || 'learning',
      title: (payload.title || 'Özel Çalışma Bloğu').trim(),
      minutes: Math.max(10, Number(payload.minutes) || 40),
      targetQuestions: Math.max(0, Number(payload.targetQuestions) || 20),
      rationale: payload.rationale || 'Kullanıcı tarafından manuel eklendi.',
      tactics: Array.isArray(payload.tactics) && payload.tactics.length
        ? payload.tactics
        : ['Çalışma süresince telefonu uzaklaştırıp kronometre başlat.', 'Çözülemeyen soruları işaretleyip hemen analiz et.'],
      completed: false,
      completedAt: null
    });
    notify();
  }

  function movePlanBlock(fromDayIndex, blockId, toDayIndex) {
    if (!state.weeklyPlan || fromDayIndex === toDayIndex) return;
    const fromDay = state.weeklyPlan.days.find((d) => d.dayIndex === fromDayIndex);
    const toDay = state.weeklyPlan.days.find((d) => d.dayIndex === toDayIndex);
    if (!fromDay || !toDay) return;
    const idx = fromDay.blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;
    const [blk] = fromDay.blocks.splice(idx, 1);
    toDay.blocks.push(blk);
    notify();
  }

  function deletePlanBlock(dayIndex, blockId) {
    if (!state.weeklyPlan) return;
    const day = state.weeklyPlan.days.find((d) => d.dayIndex === dayIndex);
    if (!day) return;
    day.blocks = day.blocks.filter((b) => b.id !== blockId);
    notify();
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.subjects)) {
      throw new Error('Geçersiz yedek dosyası formatı.');
    }
    state = normalizeState(parsed);
    notify();
  }

  function exportCSV() {
    const header = ['Tarih', 'Ders', 'Konu', 'Dogru', 'Yanlis', 'Bos', 'Net', 'Basari_%', 'Sure_dk', 'Kaynak', 'Hata_Nedenleri', 'Not'];
    const div = Number(state.settings.wrongPenaltyDivisor) || 0;
    const rows = state.questionLogs.map((l) => {
      const s = getSubject(l.subjectId);
      const t = getTopic(l.subjectId, l.topicId);
      const total = l.correct + l.wrong + l.blank;
      const net = l.correct - (div > 0 ? l.wrong / div : 0);
      const acc = total > 0 ? ((l.correct / total) * 100).toFixed(1) : '0';
      const esc = (v) => '"' + String(v || '').replace(/"/g, '""') + '"';
      return [
        l.date,
        esc(s ? s.shortName : l.subjectId),
        esc(t ? t.name : ''),
        l.correct,
        l.wrong,
        l.blank,
        net.toFixed(2),
        acc,
        l.durationMin || 0,
        esc(l.source),
        esc((l.errorTags || []).join('; ')),
        esc(l.note)
      ].join(',');
    });
    return '\uFEFF' + [header.join(','), ...rows].join('\n');
  }

  function loadDemoData() {
    const base = createDefaultState();
    base.settings.userName = 'Ayşe';
    base.settings.targetNet = 66;
    base.settings.dailyQuestionGoal = 100;
    base.settings.dailyMinutesGoal = 180;
    base.settings.examDate = addDaysISO(todayISO(), 132);

    const today = todayISO();
    const demoLogs = [
      // Sözel (Strong)
      { daysAgo: 0, s: 'sozel', t: 'sz-paragraf', c: 22, w: 3, b: 0, min: 26, src: 'Yediiklim Sözel', tags: ['dikkat'], note: 'Son 3 soruda hızlandım, dikkat kaçtı.' },
      { daysAgo: 2, s: 'sozel', t: 'sz-paragraf', c: 26, w: 3, b: 1, min: 30, src: 'Pegem AGS', tags: ['yorum'], note: '' },
      { daysAgo: 5, s: 'sozel', t: 'sz-cumle', c: 25, w: 4, b: 1, min: 28, src: 'Benim Hocam', tags: ['dikkat'], note: '' },
      { daysAgo: 9, s: 'sozel', t: 'sz-mantik', c: 12, w: 6, b: 2, min: 36, src: 'Pegem AGS', tags: ['sure', 'yorum'], note: 'Tabloyu iki ihtimalle açmayı unutunca süre gitti.' },
      { daysAgo: 14, s: 'sozel', t: 'sz-sozcuk', c: 28, w: 2, b: 0, min: 24, src: 'Yediiklim Sözel', tags: [], note: 'Çok temiz geçti.' },
      { daysAgo: 16, s: 'sozel', t: 'sz-anlatim', c: 21, w: 3, b: 1, min: 22, src: 'Benim Hocam', tags: ['yorum'], note: '' },

      // Eğitim Bilimleri (Mixed - core weak spots: Ölçme & Öğrenme, strong Gelişim & OYT)
      { daysAgo: 0, s: 'egitim', t: 'eb-olcme', c: 12, w: 9, b: 4, min: 42, src: 'Pegem Ölçme', tags: ['bilgi', 'yorum'], note: 'Madde ayırt edicilik ve bağıl değerlendirme soruları karıştı.' },
      { daysAgo: 1, s: 'egitim', t: 'eb-ogrenme', c: 15, w: 9, b: 1, min: 36, src: 'Yargı Eğitim', tags: ['bilgi', 'dikkat'], note: 'Olumsuz pekiştirme ile ceza ayrımına tekrar bakacağım.' },
      { daysAgo: 3, s: 'egitim', t: 'eb-oyt', c: 24, w: 5, b: 1, min: 34, src: 'Pegem OYT', tags: ['dikkat'], note: '' },
      { daysAgo: 4, s: 'egitim', t: 'eb-maarif', c: 16, w: 8, b: 1, min: 31, src: 'MEB Maarif Özeti', tags: ['ezber', 'bilgi'], note: 'Erdem-değer-eylem alt bileşenleri unutulmuş.' },
      { daysAgo: 6, s: 'egitim', t: 'eb-olcme', c: 10, w: 11, b: 4, min: 44, src: 'Yediiklim AGS', tags: ['bilgi', 'sure'], note: 'İstatistik sorularında formül tereddüdü yaşadım.' },
      { daysAgo: 8, s: 'egitim', t: 'eb-gelisim', c: 27, w: 3, b: 0, min: 28, src: 'Benim Hocam', tags: [], note: 'Piaget ve Erikson oturdu.' },
      { daysAgo: 11, s: 'egitim', t: 'eb-rehberlik', c: 22, w: 4, b: 1, min: 30, src: 'Pegem AGS', tags: ['yorum'], note: '' },
      { daysAgo: 13, s: 'egitim', t: 'eb-sinif', c: 20, w: 2, b: 0, min: 21, src: 'Yargı Eğitim', tags: ['dikkat'], note: '' },
      { daysAgo: 15, s: 'egitim', t: 'eb-tme', c: 17, w: 6, b: 2, min: 26, src: 'MEB Mevzuat Seti', tags: ['ezber'], note: 'Teşkilat şeması tekrar gerekli.' },

      // Sayısal Yetenek (Weak in Mantıksal Muhakeme & Pace)
      { daysAgo: 1, s: 'sayisal', t: 'sy-mantik', c: 8, w: 8, b: 4, min: 48, src: 'Pegem Sayısal', tags: ['sure', 'yorum'], note: 'Uzun metinli sorularda takıldım, turlama yapmalıydım.' },
      { daysAgo: 2, s: 'sayisal', t: 'sy-problemler', c: 14, w: 6, b: 3, min: 45, src: 'Yediiklim Problem', tags: ['sure', 'dikkat'], note: '' },
      { daysAgo: 5, s: 'sayisal', t: 'sy-grafik', c: 19, w: 5, b: 1, min: 34, src: 'Benim Hocam', tags: ['dikkat'], note: 'Daire grafiğinde toplam kişi sayısını yanlış okudum.' },
      { daysAgo: 7, s: 'sayisal', t: 'sy-oran', c: 21, w: 4, b: 0, min: 30, src: 'Pegem Sayısal', tags: ['dikkat'], note: '' },
      { daysAgo: 12, s: 'sayisal', t: 'sy-temel', c: 25, w: 3, b: 2, min: 31, src: 'Yediiklim AGS', tags: [], note: '' },

      // Mevzuat (Weak in 7528 & Anayasa ezber)
      { daysAgo: 2, s: 'mevzuat', t: 'mv-7528', c: 11, w: 9, b: 2, min: 26, src: 'AGS Mevzuat Bankası', tags: ['ezber', 'bilgi'], note: 'Akademi süreleri ve disiplin hükümleri karışıyor.' },
      { daysAgo: 6, s: 'mevzuat', t: 'mv-1739', c: 20, w: 5, b: 0, min: 22, src: 'AGS Mevzuat Bankası', tags: ['ezber'], note: '' },
      { daysAgo: 10, s: 'mevzuat', t: 'mv-anayasa', c: 15, w: 8, b: 2, min: 29, src: 'Pegem Mevzuat', tags: ['ezber', 'dikkat'], note: '' },

      // Tarih
      { daysAgo: 3, s: 'tarih', t: 'tr-milli', c: 19, w: 5, b: 1, min: 24, src: 'Ramazan Yetgin', tags: ['ezber'], note: '' },
      { daysAgo: 9, s: 'tarih', t: 'tr-osmanli', c: 16, w: 7, b: 2, min: 28, src: 'Pegem Tarih', tags: ['ezber', 'bilgi'], note: 'Dağılma dönemi ıslahatları tekrar istiyor.' },
      { daysAgo: 17, s: 'tarih', t: 'tr-inkilap', c: 22, w: 3, b: 0, min: 20, src: 'Benim Hocam', tags: [], note: '' },

      // Coğrafya (Strong but one stale)
      { daysAgo: 4, s: 'cografya', t: 'cg-ekonomi', c: 21, w: 4, b: 0, min: 22, src: 'Bayram Meral', tags: ['ezber'], note: '' },
      { daysAgo: 13, s: 'cografya', t: 'cg-konum', c: 24, w: 2, b: 0, min: 19, src: 'Pegem Coğrafya', tags: [], note: 'Harita tekrarı çok işe yaradı.' },
      { daysAgo: 15, s: 'cografya', t: 'cg-iklim', c: 20, w: 3, b: 0, min: 20, src: 'Bayram Meral', tags: [], note: '' }
    ];

    base.questionLogs = demoLogs.map((item, idx) => ({
      id: 'demo_log_' + idx,
      date: addDaysISO(today, -item.daysAgo),
      createdAt: new Date(Date.now() - item.daysAgo * 86400000).toISOString(),
      subjectId: item.s,
      topicId: item.t,
      correct: item.c,
      wrong: item.w,
      blank: item.b,
      durationMin: item.min,
      source: item.src,
      errorTags: item.tags,
      note: item.note
    }));

    // Sync topic statuses, confidence, notes, lastStudiedAt
    const findT = (sid, tid) => {
      const s = base.subjects.find((x) => x.id === sid);
      return s ? s.topics.find((y) => y.id === tid) : null;
    };
    base.questionLogs.forEach((l) => {
      const t = findT(l.subjectId, l.topicId);
      if (t) {
        if (!t.lastStudiedAt || l.date > t.lastStudiedAt) t.lastStudiedAt = l.date;
        if (t.status === 'not_started') t.status = 'practicing';
      }
    });

    const tweaks = [
      ['egitim', 'eb-olcme', { status: 'needs_review', confidence: 2, notes: 'Standart sapma büyüdükçe grup heterojenleşir, ayırt edicilik yükselir. Güvenirlik ≠ Geçerlik!' }],
      ['egitim', 'eb-ogrenme', { status: 'needs_review', confidence: 2, notes: 'Olumsuz pekiştirme: itici uyarıcı ortamdan çıkarılır, davranış ARTAR.' }],
      ['egitim', 'eb-maarif', { status: 'learning', confidence: 2, notes: 'Çatı değerler: Adalet, Saygı, Sorumluluk (kök değerler ile karıştırma).' }],
      ['egitim', 'eb-gelisim', { status: 'mastered', confidence: 5, notes: 'Tüm dönem tabloları tamamlandı.' }],
      ['egitim', 'eb-oyt', { status: 'practicing', confidence: 4 }],
      ['egitim', 'eb-sinif', { status: 'mastered', confidence: 4 }],
      ['sozel', 'sz-paragraf', { status: 'mastered', confidence: 5, notes: 'Günde 20 soru rutinim devam ediyor.' }],
      ['sozel', 'sz-sozcuk', { status: 'mastered', confidence: 5 }],
      ['sozel', 'sz-mantik', { status: 'needs_review', confidence: 2 }],
      ['sayisal', 'sy-mantik', { status: 'needs_review', confidence: 2 }],
      ['sayisal', 'sy-temel', { status: 'mastered', confidence: 4 }],
      ['mevzuat', 'mv-7528', { status: 'learning', confidence: 2, notes: 'Hazırlık eğitimi ve kariyer basamağı süreleri tekrar yazılacak.' }],
      ['cografya', 'cg-konum', { status: 'mastered', confidence: 5 }]
    ];
    tweaks.forEach(([sid, tid, patch]) => {
      const t = findT(sid, tid);
      if (t) Object.assign(t, patch);
    });

    // 3 progressive AGS mock exams
    base.mockExams = [
      {
        id: 'demo_mock_1',
        date: addDaysISO(today, -16),
        title: 'AGS Başlangıç Denemesi #1',
        type: 'AGS',
        durationMin: 112,
        totalQuestions: 80,
        breakdown: [
          { subjectId: 'egitim', correct: 18, wrong: 9, blank: 3 },
          { subjectId: 'sozel', correct: 11, wrong: 3, blank: 1 },
          { subjectId: 'sayisal', correct: 8, wrong: 4, blank: 3 },
          { subjectId: 'mevzuat', correct: 4, wrong: 3, blank: 1 },
          { subjectId: 'tarih', correct: 4, wrong: 2, blank: 0 },
          { subjectId: 'cografya', correct: 5, wrong: 1, blank: 0 }
        ],
        note: 'İlk deneme; zaman yönetimi özellikle Sayısalda zorladı.'
      },
      {
        id: 'demo_mock_2',
        date: addDaysISO(today, -9),
        title: 'Pegem AGS Türkiye Geneli #2',
        type: 'AGS',
        durationMin: 108,
        totalQuestions: 80,
        breakdown: [
          { subjectId: 'egitim', correct: 20, wrong: 8, blank: 2 },
          { subjectId: 'sozel', correct: 12, wrong: 2, blank: 1 },
          { subjectId: 'sayisal', correct: 10, wrong: 3, blank: 2 },
          { subjectId: 'mevzuat', correct: 5, wrong: 2, blank: 1 },
          { subjectId: 'tarih', correct: 4, wrong: 2, blank: 0 },
          { subjectId: 'cografya', correct: 5, wrong: 1, blank: 0 }
        ],
        note: 'Turlama tekniğiyle Sayısalda +2 net arttı.'
      },
      {
        id: 'demo_mock_3',
        date: addDaysISO(today, -2),
        title: 'Yediiklim AGS Genel #3',
        type: 'AGS',
        durationMin: 106,
        totalQuestions: 80,
        breakdown: [
          { subjectId: 'egitim', correct: 22, wrong: 6, blank: 2 },
          { subjectId: 'sozel', correct: 13, wrong: 2, blank: 0 },
          { subjectId: 'sayisal', correct: 10, wrong: 4, blank: 1 },
          { subjectId: 'mevzuat', correct: 6, wrong: 2, blank: 0 },
          { subjectId: 'tarih', correct: 5, wrong: 1, blank: 0 },
          { subjectId: 'cografya', correct: 5, wrong: 1, blank: 0 }
        ],
        note: 'Ölçme ve 7528 eksikleri kapanınca hedef 66 net rahat geçilir!'
      }
    ];

    base.studySessions = [
      { id: 'demo_ses_1', date: today, subjectId: 'egitim', topicId: 'eb-olcme', minutes: 45, mode: 'pomodoro' },
      { id: 'demo_ses_2', date: addDaysISO(today, -1), subjectId: 'sayisal', topicId: 'sy-mantik', minutes: 50, mode: 'pomodoro' },
      { id: 'demo_ses_3', date: addDaysISO(today, -2), subjectId: 'egitim', topicId: 'eb-maarif', minutes: 106, mode: 'exam' }
    ];

    state = base;
    if (window.AGS.Analyzer && window.AGS.Planner) {
      const analysis = window.AGS.Analyzer.analyze(state);
      state.weeklyPlan = window.AGS.Planner.generateWeeklyPlan(state, analysis);
      // Mark first 2 blocks of today as completed for realism
      if (state.weeklyPlan && state.weeklyPlan.days.length) {
        const jsDay = new Date().getDay();
        const planIdx = (jsDay + 6) % 7;
        const tDay = state.weeklyPlan.days.find((d) => d.dayIndex === planIdx);
        if (tDay && tDay.blocks.length) {
          tDay.blocks[0].completed = true;
          tDay.blocks[0].completedAt = new Date().toISOString();
        }
      }
    }
    notify();
  }

  function addCustomQuestions(items) {
    if (!Array.isArray(items) || !items.length) return 0;
    const added = [];
    items.forEach((raw) => {
      if (!raw || typeof raw !== 'object') return;
      const stem = String(raw.stem || '').trim();
      const opts = Array.isArray(raw.options) ? raw.options.map((o) => String(o == null ? '' : o).trim()) : [];
      const ans = Number(raw.answer);
      if (!stem || opts.length !== 5 || opts.some((o) => !o) || !Number.isInteger(ans) || ans < 0 || ans > 4) return;
      added.push({
        id: raw.id || uid('cq'),
        subjectId: raw.subjectId || 'egitim',
        topicId: raw.topicId || '',
        source: String(raw.source || 'Diğer / Kendi Notlarım').trim(),
        examStyle: String(raw.examStyle || 'AGS Tarzı').trim(),
        difficulty: ['temel', 'orta', 'zor'].includes(raw.difficulty) ? raw.difficulty : 'orta',
        stem,
        options: opts,
        answer: ans,
        explanation: String(raw.explanation || '').trim(),
        createdAt: raw.createdAt || new Date().toISOString()
      });
    });
    if (!added.length) return 0;
    state.customQuestions = added.concat(state.customQuestions);
    notify();
    return added.length;
  }

  function deleteCustomQuestion(id) {
    state.customQuestions = state.customQuestions.filter((q) => q.id !== id);
    notify();
  }

  function recordQuestionResults(resultsArray) {
    if (!Array.isArray(resultsArray) || !resultsArray.length) return;
    const now = new Date().toISOString();
    resultsArray.forEach((r) => {
      if (!r || !r.questionId) return;
      const prev = state.solvedQuestionHistory[r.questionId] || { attempts: 0, correct: 0, lastResult: 'blank', lastAt: now };
      prev.attempts += 1;
      if (r.result === 'correct') prev.correct += 1;
      prev.lastResult = r.result;
      prev.lastAt = now;
      state.solvedQuestionHistory[r.questionId] = prev;
    });
    notify();
  }

  function resetAllData() {
    state = createDefaultState();
    notify();
  }

  window.AGS.Store = {
    uid,
    todayISO,
    toISODate,
    addDaysISO,
    getState,
    subscribe,
    updateSettings,
    updatePlanConfig,
    setWeeklyPlan,
    getSubject,
    getTopic,
    addSubject,
    updateSubject,
    deleteSubject,
    toggleOabtSubject,
    addTopic,
    updateTopic,
    deleteTopic,
    addQuestionLog,
    updateQuestionLog,
    deleteQuestionLog,
    addMockExam,
    deleteMockExam,
    addStudySession,
    togglePlanBlock,
    addCustomPlanBlock,
    movePlanBlock,
    deletePlanBlock,
    addCustomQuestions,
    deleteCustomQuestion,
    recordQuestionResults,
    exportJSON,
    importJSON,
    exportCSV,
    loadDemoData,
    resetAllData
  };
})();

