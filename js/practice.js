(function () {
  window.AGS = window.AGS || {};

  const { Curriculum, Store, Analyzer, Charts, QuestionBank } = window.AGS;
  const LETTERS = ['A', 'B', 'C', 'D', 'E'];

  const stateUI = {
    subtab: 'quiz', // 'quiz' | 'pdf' | 'import'
    // Quiz setup
    setup: {
      mode: 'weakness',
      subjectId: '',
      topicId: '',
      source: 'all',
      difficulty: 'all',
      count: 10,
      feedback: 'instant' // 'instant' | 'exam'
    },
    // Active quiz or finished result
    session: null,
    quizInterval: null,
    // PDF + Optical Form state
    pdf: {
      url: null,
      fileObj: null,
      fileName: '',
      onlyOptical: false,
      publisher: 'Pegem Akademi',
      customSource: '',
      subjectId: 'egitim',
      topicId: 'eb-olcme',
      count: 20,
      answers: {}, // { 1: 'A', 2: 'C', ... }
      keyText: '',
      graded: null, // { correct, wrong, blank, net, acc, keyArr, rows }
      errorTags: [],
      note: '',
      elapsedSec: 0,
      running: false,
      saved: false,
      // Auto ✓ / ✗ PDF Scanner state
      scanMode: 'auto', // 'auto' | 'color' | 'mono'
      scanSensitivity: 'medium', // 'low' | 'medium' | 'high'
      scanning: false,
      scanProgress: '',
      scanResult: null,
      manualAdj: { correct: 0, wrong: 0 },
      scanSaved: false
    },
    optInterval: null,
    // Import & Custom library + PDF -> Question Bank Extractor
    importDraft: {
      subjectId: 'egitim',
      topicId: 'eb-olcme',
      source: 'Pegem Akademi',
      examStyle: 'AGS Tarzı',
      difficulty: 'orta',
      autoClassify: true,
      bulkText: '',
      filterSubject: '',
      filterSource: 'all',
      pdfExtracting: false,
      pdfProgress: '',
      extractedItems: [],
      extractStats: null,
      previewKeyText: ''
    }
  };

  let rerenderCallback = null;
  let toastCallback = null;
  let navigateCallback = null;

  function configure(hooks) {
    hooks = hooks || {};
    rerenderCallback = hooks.onRender || null;
    toastCallback = hooks.onToast || null;
    navigateCallback = hooks.onNavigate || null;
  }

  function rerender() {
    if (typeof rerenderCallback === 'function') rerenderCallback();
  }

  function toast(msg) {
    if (typeof toastCallback === 'function') toastCallback(msg);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function fmtNum(val, digits) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
    return Number(val).toFixed(digits != null ? digits : 0).replace('.', ',');
  }

  function stopQuizTimer() {
    if (stateUI.quizInterval) {
      clearInterval(stateUI.quizInterval);
      stateUI.quizInterval = null;
    }
  }

  function startQuizTimer() {
    stopQuizTimer();
    stateUI.quizInterval = setInterval(() => {
      const s = stateUI.session;
      if (!s || s.status !== 'active') {
        stopQuizTimer();
        return;
      }
      s.elapsedSec += 1;
      const el = document.getElementById('quizElapsedTimer');
      if (el) el.textContent = fmtMMSS(s.elapsedSec);
    }, 1000);
  }

  function stopOptTimer() {
    stateUI.pdf.running = false;
    if (stateUI.optInterval) {
      clearInterval(stateUI.optInterval);
      stateUI.optInterval = null;
    }
  }

  function startOptTimer() {
    if (stateUI.pdf.running) return;
    stateUI.pdf.running = true;
    stateUI.optInterval = setInterval(() => {
      if (!stateUI.pdf.running) {
        stopOptTimer();
        return;
      }
      stateUI.pdf.elapsedSec += 1;
      const el = document.getElementById('optStopwatchDisplay');
      if (el) el.textContent = fmtMMSS(stateUI.pdf.elapsedSec);
    }, 1000);
    const btn = document.getElementById('optTimerToggleBtn');
    if (btn) btn.textContent = '⏸ Duraklat';
  }

  function getUniqueSources(state) {
    const set = new Set(QuestionBank.PUBLISHER_PRESETS);
    (state.customQuestions || []).forEach((q) => { if (q.source) set.add(q.source); });
    return Array.from(set);
  }

  function getAvailableSourcesInBank(state) {
    const set = new Set();
    QuestionBank.getAllQuestions(state).forEach((q) => { if (q.source) set.add(q.source); });
    return Array.from(set);
  }

  function getMatchingCount(state, analysis) {
    const s = stateUI.setup;
    if (s.mode === 'wrong_retry') {
      const hist = state.solvedQuestionHistory || {};
      return QuestionBank.getAllQuestions(state).filter((q) => {
        if (!hist[q.id] || hist[q.id].lastResult !== 'wrong') return false;
        if (s.subjectId && q.subjectId !== s.subjectId) return false;
        if (s.topicId && q.topicId !== s.topicId) return false;
        return true;
      }).length;
    }
    if (s.mode === 'custom') {
      return (state.customQuestions || []).filter((q) => {
        if (s.subjectId && q.subjectId !== s.subjectId) return false;
        if (s.topicId && q.topicId !== s.topicId) return false;
        if (s.source !== 'all' && q.source !== s.source) return false;
        return true;
      }).length;
    }
    return QuestionBank.getAllQuestions(state).filter((q) => {
      if (s.subjectId && q.subjectId !== s.subjectId) return false;
      if (s.topicId && q.topicId !== s.topicId) return false;
      if (s.difficulty !== 'all' && q.difficulty !== s.difficulty) return false;
      if (s.source !== 'all' && q.source !== s.source) return false;
      return true;
    }).length;
  }

  function launchQuiz(customOpts) {
    const state = Store.getState();
    const analysis = Analyzer.analyze(state);
    const opts = customOpts || stateUI.setup;
    const questions = QuestionBank.buildQuiz(state, analysis, opts);
    if (!questions.length) {
      toast('Bu filtrelere uygun soru bulunamadı.');
      return;
    }
    stateUI.subtab = 'quiz';
    stateUI.session = {
      status: 'active',
      mode: opts.mode || 'topic',
      feedback: opts.feedback || 'instant',
      questions,
      index: 0,
      answers: {}, // { qId: 0..4 }
      eliminated: {}, // { qId: [0, 2] }
      flagged: {}, // { qId: true }
      errorTags: {}, // { qId: ['bilgi', ...] }
      elapsedSec: 0,
      logged: false,
      summary: null
    };
    startQuizTimer();
    rerender();
  }

  function startTopicQuiz(subjectId, topicId) {
    stateUI.setup.mode = 'topic';
    stateUI.setup.subjectId = subjectId || '';
    stateUI.setup.topicId = topicId || '';
    stateUI.setup.difficulty = 'all';
    stateUI.setup.source = 'all';
    stateUI.setup.count = 10;
    stateUI.setup.feedback = 'instant';
    launchQuiz(stateUI.setup);
  }

  function finishQuiz() {
    const s = stateUI.session;
    if (!s || s.status !== 'active') return;
    stopQuizTimer();
    s.status = 'finished';

    const state = Store.getState();
    const div = Number(state.settings.wrongPenaltyDivisor) || 0;
    let totalC = 0, totalW = 0, totalB = 0;
    const grouped = {};
    const historyBatch = [];

    s.questions.forEach((q) => {
      const picked = s.answers[q.id];
      let res = 'blank';
      if (picked === undefined || picked === null) {
        totalB += 1;
      } else if (picked === q.answer) {
        totalC += 1;
        res = 'correct';
      } else {
        totalW += 1;
        res = 'wrong';
      }
      historyBatch.push({ questionId: q.id, result: res });

      const gKey = q.subjectId + '::' + (q.topicId || '') + '::' + (q.source || 'AGS Akademi (Özgün)');
      if (!grouped[gKey]) {
        grouped[gKey] = {
          subjectId: q.subjectId,
          topicId: q.topicId || '',
          source: q.source || 'AGS Akademi (Özgün)',
          correct: 0,
          wrong: 0,
          blank: 0,
          tags: new Set()
        };
      }
      if (res === 'correct') grouped[gKey].correct += 1;
      else if (res === 'wrong') grouped[gKey].wrong += 1;
      else grouped[gKey].blank += 1;
      (s.errorTags[q.id] || []).forEach((tag) => grouped[gKey].tags.add(tag));
    });

    const totalQ = s.questions.length;
    const net = Analyzer.calcNet(totalC, totalW, div);
    const acc = Analyzer.calcAccuracy(totalC, totalQ);
    const avgSec = totalQ > 0 ? s.elapsedSec / totalQ : 0;
    const totalMin = Math.max(1, Math.round(s.elapsedSec / 60));

    // Topic breakdown summary
    const topicMap = {};
    s.questions.forEach((q) => {
      const key = q.subjectId + '::' + (q.topicId || '');
      if (!topicMap[key]) {
        const sub = Store.getSubject(q.subjectId);
        const top = Store.getTopic(q.subjectId, q.topicId);
        topicMap[key] = {
          subjectId: q.subjectId,
          topicId: q.topicId,
          subjectName: sub ? sub.shortName : q.subjectId,
          subjectColor: sub ? sub.color : 'var(--accent)',
          topicName: top ? top.name : 'Genel',
          correct: 0, wrong: 0, blank: 0, total: 0
        };
      }
      topicMap[key].total += 1;
      const picked = s.answers[q.id];
      if (picked === undefined || picked === null) topicMap[key].blank += 1;
      else if (picked === q.answer) topicMap[key].correct += 1;
      else topicMap[key].wrong += 1;
    });
    const topicBreakdown = Object.values(topicMap).sort((a, b) => (a.correct / a.total) - (b.correct / b.total));

    s.summary = { totalQ, correct: totalC, wrong: totalW, blank: totalB, net, acc, avgSec, totalMin, topicBreakdown };

    // Prevent double logging!
    if (!s.logged) {
      s.logged = true;
      Store.recordQuestionResults(historyBatch);
      const groups = Object.values(grouped);
      let remainingMin = totalMin;
      groups.forEach((g, idx) => {
        const gTot = g.correct + g.wrong + g.blank;
        const gMin = idx === groups.length - 1
          ? Math.max(1, remainingMin)
          : Math.max(1, Math.round((gTot / totalQ) * totalMin));
        remainingMin -= gMin;
        Store.addQuestionLog({
          date: Store.todayISO(),
          subjectId: g.subjectId,
          topicId: g.topicId,
          correct: g.correct,
          wrong: g.wrong,
          blank: g.blank,
          durationMin: gMin,
          source: g.source,
          errorTags: Array.from(g.tags),
          note: 'Test Stüdyosu (' + totalQ + ' soruluk oturum)'
        });
      });
      toast('Sonuçlar analiz & soru günlüğüne otomatik işlendi! ✅');
    }

    rerender();
  }

  // ========= SUB-TAB BAR =========
  function renderSubtabs(state) {
    const builtCount = QuestionBank.BUILT_IN_QUESTIONS.length;
    const customCount = (state.customQuestions || []).length;
    const tabs = [
      { id: 'quiz', label: '🎯 Test Stüdyosu (' + (builtCount + customCount) + ')' },
      { id: 'pdf', label: '📄 PDF + Optik Form' },
      { id: 'import', label: '➕ PDF / Soru Aktar' }
    ];
    return '<div class="seg-tabs">' + tabs.map((t) =>
      '<button type="button" class="seg-tab' + (stateUI.subtab === t.id ? ' active' : '') + '"' +
      ' data-action="practice-subtab" data-tab="' + t.id + '">' + esc(t.label) + '</button>'
    ).join('') + '</div>';
  }

  // ========= SUB-TAB 1: QUIZ LOBBY / RUNNER / RESULTS =========
  function renderQuizLobby(state, analysis) {
    const s = stateUI.setup;
    const matchCount = getMatchingCount(state, analysis);
    const wrongCount = Object.values(state.solvedQuestionHistory || {}).filter((h) => h.lastResult === 'wrong').length;
    const customCount = (state.customQuestions || []).length;
    const allSources = getAvailableSourcesInBank(state);

    const modes = [
      { id: 'weakness', icon: '🔥', title: 'Eksik Kapatma Testi', desc: 'Analizde en acil görünen konulardan ve önceki yanlışlarından soru seçer.' },
      { id: 'mini_mock', icon: '🎯', title: 'AGS Karma Mini Deneme', desc: 'Resmî AGS ders ağırlıklarına göre karışık sınav provası oluşturur.' },
      { id: 'topic', icon: '📚', title: 'Konu / Ders Bazlı Test', desc: 'Seçtiğin ders, konu ve zorluk seviyesine göre test üretir.' },
      { id: 'wrong_retry', icon: '🔁', title: 'Yanlışlarımı Tekrar Çöz', desc: 'Daha önce yanlış yaptığın sorular (' + wrongCount + ' kayıtlı).' },
      { id: 'custom', icon: '🗂️', title: 'Kendi Soru Setlerim', desc: 'İçe aktardığın / eklediğin özel sorular (' + customCount + ' soru).' }
    ];

    const subOpts = '<option value="">Tüm Dersler</option>' + state.subjects.map((sub) =>
      '<option value="' + esc(sub.id) + '"' + (s.subjectId === sub.id ? ' selected' : '') + '>' + esc(sub.shortName) + '</option>'
    ).join('');
    const selSub = s.subjectId ? Store.getSubject(s.subjectId) : null;
    const topOpts = '<option value="">Tüm Konular</option>' + (selSub ? selSub.topics.map((t) =>
      '<option value="' + esc(t.id) + '"' + (s.topicId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'
    ).join('') : '');
    const srcOpts = '<option value="all">Tüm Kaynaklar</option>' + allSources.map((src) =>
      '<option value="' + esc(src) + '"' + (s.source === src ? ' selected' : '') + '>' + esc(src) + '</option>'
    ).join('');

    return (
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Test Modu Seç</h3><div class="card-sub">Çözdüğün her testin D/Y/B sonucu otomatik olarak Soru Takibi ve Eksik Analizine işlenir</div></div>' +
      '<span class="pill pill-accent tabular">' + matchCount + ' uygun soru</span></div>' +
      '<div class="grid-3">' +
      modes.map((m) =>
        '<button type="button" class="subject-tile' + (s.mode === m.id ? ' active' : '') + '" data-action="practice-set-mode" data-mode="' + m.id + '">' +
        '<div style="font-weight:800;font-size:0.95rem">' + m.icon + ' ' + esc(m.title) + '</div>' +
        '<div class="muted" style="font-size:0.78rem">' + esc(m.desc) + '</div></button>'
      ).join('') +
      '</div></div>' +
      '<div class="card">' +
      '<div class="form-grid">' +
      '<div class="form-field"><label class="form-label">Ders</label><select data-practice-setup="subjectId">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Konu</label><select data-practice-setup="topicId"' + (!selSub ? ' disabled' : '') + '>' + topOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Kaynak / Yayınevi</label><select data-practice-setup="source">' + srcOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Zorluk</label>' +
      '<select data-practice-setup="difficulty">' +
      '<option value="all"' + (s.difficulty === 'all' ? ' selected' : '') + '>Tümü</option>' +
      '<option value="temel"' + (s.difficulty === 'temel' ? ' selected' : '') + '>Temel</option>' +
      '<option value="orta"' + (s.difficulty === 'orta' ? ' selected' : '') + '>Orta</option>' +
      '<option value="zor"' + (s.difficulty === 'zor' ? ' selected' : '') + '>Zor</option>' +
      '</select></div>' +
      '<div class="form-field"><label class="form-label">Soru Sayısı</label>' +
      '<div class="chip-group">' + [5, 10, 15, 20, 30].map((n) =>
        '<button type="button" class="chip-btn' + (Number(s.count) === n ? ' active' : '') + '" data-action="practice-set-count" data-val="' + n + '">' + n + '</button>'
      ).join('') + '</div></div>' +
      '<div class="form-field"><label class="form-label">Geri Bildirim Modu</label>' +
      '<div class="chip-group">' +
      '<button type="button" class="chip-btn' + (s.feedback === 'instant' ? ' active' : '') + '" data-action="practice-set-feedback" data-val="instant">Anında Çözüm</button>' +
      '<button type="button" class="chip-btn' + (s.feedback === 'exam' ? ' active' : '') + '" data-action="practice-set-feedback" data-val="exam">Sınav Modu</button>' +
      '</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:16px;flex-wrap:wrap">' +
      '<div class="muted" style="font-size:0.84rem">Dahili 72 özgün MEB-AGS sorusu (tümü telifsiz & çözümlü) + kendi eklediğin sorular.</div>' +
      '<button type="button" class="btn btn-primary" data-action="practice-start-quiz"' + (matchCount === 0 ? ' disabled' : '') + '>▶ Testi Başlat (' + Math.min(Number(s.count), matchCount) + ' Soru)</button>' +
      '</div></div>'
    );
  }

  function renderQuizRunner() {
    const s = stateUI.session;
    const q = s.questions[s.index];
    const sub = Store.getSubject(q.subjectId);
    const top = Store.getTopic(q.subjectId, q.topicId);
    const picked = s.answers[q.id];
    const hasPicked = picked !== undefined && picked !== null;
    const isInstantReveal = s.feedback === 'instant' && hasPicked;
    const elimArr = s.eliminated[q.id] || [];
    const isFlagged = Boolean(s.flagged[q.id]);
    const tags = s.errorTags[q.id] || [];

    const navPills = s.questions.map((item, idx) => {
      const a = s.answers[item.id];
      const answered = a !== undefined && a !== null;
      const cls = ['q-nav-pill'];
      if (idx === s.index) cls.push('current');
      if (s.flagged[item.id]) cls.push('flagged');
      if (s.feedback === 'instant' && answered) {
        cls.push(a === item.answer ? 'correct' : 'wrong');
      } else if (answered) {
        cls.push('answered');
      }
      return '<button type="button" class="' + cls.join(' ') + '" data-action="practice-jump" data-idx="' + idx + '">' + (idx + 1) + '</button>';
    }).join('');

    const optionsHtml = q.options.map((optText, idx) => {
      const isElim = elimArr.includes(idx);
      const isSel = picked === idx;
      const cls = ['q-option'];
      if (isElim && !isSel) cls.push('eliminated');
      if (isSel) cls.push('selected');
      if (isInstantReveal) {
        if (idx === q.answer) cls.push('is-correct');
        else if (isSel && idx !== q.answer) cls.push('is-wrong');
      }
      return (
        '<div class="' + cls.join(' ') + '">' +
        '<button type="button" class="q-opt-main" data-action="practice-pick" data-idx="' + idx + '">' +
        '<span class="q-opt-letter">' + LETTERS[idx] + '</span>' +
        '<span class="q-opt-text">' + esc(optText) + '</span>' +
        '</button>' +
        (!isInstantReveal ? '<button type="button" class="q-elim-btn" data-action="practice-elim" data-idx="' + idx + '" title="Şıkkı ele">✕</button>' : '') +
        '</div>'
      );
    }).join('');

    let feedbackBox = '';
    if (isInstantReveal) {
      const isRight = picked === q.answer;
      feedbackBox = (
        '<div class="q-explanation ' + (isRight ? 'ok' : 'bad') + '">' +
        '<div style="font-weight:800;margin-bottom:4px">' + (isRight ? '✅ Doğru Cevap!' : '❌ Yanlış — Doğru cevap: ' + LETTERS[q.answer]) + '</div>' +
        (q.explanation ? '<div style="font-size:0.88rem;line-height:1.5">' + esc(q.explanation) + '</div>' : '') +
        (!isRight ? (
          '<div style="margin-top:10px">' +
          '<div class="form-label" style="margin-bottom:5px">Hata nedenini işaretle (analizde kullanılır):</div>' +
          '<div class="chip-group">' + Curriculum.ERROR_TAGS.map((t) =>
            '<button type="button" class="chip-btn' + (tags.includes(t.id) ? ' active-danger' : '') + '" data-action="practice-tag" data-qid="' + esc(q.id) + '" data-tag="' + t.id + '">' + esc(t.short) + '</button>'
          ).join('') +
          '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-add-wrong-note" data-qid="' + esc(q.id) + '">📝 Yanlış Defterine Ekle</button>' +
          '</div></div>'
        ) : '') +
        '</div>'
      );
    }

    return (
      '<div class="card">' +
      '<div class="card-header" style="margin-bottom:10px">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<span class="pill pill-accent tabular">Soru ' + (s.index + 1) + ' / ' + s.questions.length + '</span>' +
      '<span class="pill-mini" style="background:var(--surface-3);color:var(--text)"><span class="dot" style="background:' + esc(sub ? sub.color : '#64748B') + '"></span>' + esc(sub ? sub.shortName : '') + '</span>' +
      (top ? '<span class="pill-mini">' + esc(top.name) + '</span>' : '') +
      '<span class="pill-mini">' + esc(q.difficulty) + '</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:8px">' +
      '<span class="pill pill-warning tabular" id="quizElapsedTimer">' + fmtMMSS(s.elapsedSec) + '</span>' +
      '<button type="button" class="btn btn-sm ' + (isFlagged ? 'btn-danger' : 'btn-secondary') + '" data-action="practice-flag">' + (isFlagged ? '🚩 İşaretli' : '⚑ Turlama') + '</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="practice-finish">Testi Bitir</button>' +
      '</div></div>' +
      '<div class="q-nav-grid">' + navPills + '</div>' +
      '</div>' +
      '<div class="card q-stage">' +
      '<div class="q-meta-line muted">' + esc(q.source) + ' • ' + esc(q.examStyle || 'AGS Tarzı') + '</div>' +
      '<div class="q-stem">' + esc(q.stem) + '</div>' +
      '<div class="q-options">' + optionsHtml + '</div>' +
      feedbackBox +
      '<div class="q-footer-nav">' +
      '<button type="button" class="btn btn-secondary" data-action="practice-prev"' + (s.index === 0 ? ' disabled' : '') + '>← Önceki</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="practice-clear-answer">Seçimi Temizle</button>' +
      (s.index < s.questions.length - 1
        ? '<button type="button" class="btn btn-primary" data-action="practice-next">Sonraki →</button>'
        : '<button type="button" class="btn btn-primary" data-action="practice-finish">✅ Testi Bitir & Analiz Et</button>') +
      '</div></div>'
    );
  }

  function renderQuizResults() {
    const s = stateUI.session;
    const sum = s.summary;
    const worstTopic = sum.topicBreakdown.length ? sum.topicBreakdown[0] : null;
    const coachText = worstTopic && (worstTopic.wrong > 0 || worstTopic.blank > 0)
      ? 'Bu testte en çok puan kaybı "' + worstTopic.topicName + '" konusunda (' + worstTopic.correct + '/' + worstTopic.total + ' doğru). Sonuçların analiz ekranına ve soru günlüğüne otomatik işlendi; istersen tek tıkla haftalık programını bu sonuca göre yenileyebilirsin.'
      : 'Müthiş performans! Sonuçların analiz ekranına ve soru günlüğüne otomatik kaydedildi.';

    const topicRows = sum.topicBreakdown.map((t) => {
      const pct = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0;
      return (
        '<div class="coach-item" style="border-left:4px solid ' + esc(t.subjectColor) + '">' +
        '<div class="coach-item-top"><div><strong>' + esc(t.topicName) + '</strong><div class="muted" style="font-size:0.78rem">' + esc(t.subjectName) + '</div></div>' +
        '<span class="pill tabular ' + (pct < 60 ? 'pill-danger' : pct < 80 ? 'pill-warning' : 'pill-success') + '">%' + pct + ' (' + t.correct + 'D ' + t.wrong + 'Y ' + t.blank + 'B)</span></div>' +
        '</div>'
      );
    }).join('');

    const reviewCards = s.questions.map((q, idx) => {
      const picked = s.answers[q.id];
      const isRight = picked === q.answer;
      const isBlank = picked === undefined || picked === null;
      const cls = isBlank ? '' : (isRight ? 'ok' : 'bad');
      return (
        '<div class="q-review-card ' + cls + '">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">' +
        '<strong>Soru ' + (idx + 1) + '</strong>' +
        '<span class="pill-mini ' + (isBlank ? '' : isRight ? 'pill-success' : 'pill-danger') + '">' +
        (isBlank ? 'Boş • Doğru: ' + LETTERS[q.answer] : isRight ? 'Doğru (' + LETTERS[picked] + ')' : 'Senin: ' + LETTERS[picked] + ' • Doğru: ' + LETTERS[q.answer]) +
        '</span></div>' +
        '<div style="font-size:0.9rem;margin-bottom:6px">' + esc(q.stem) + '</div>' +
        (q.explanation ? '<div class="topic-tip-box">💡 ' + esc(q.explanation) + '</div>' : '') +
        (!isRight ? '<div style="margin-top:8px"><button type="button" class="btn btn-secondary btn-xs" data-action="practice-add-wrong-note" data-qid="' + esc(q.id) + '">📝 Yanlış Defterine Ekle</button></div>' : '') +
        '</div>'
      );
    }).join('');

    return (
      '<div class="card">' +
      '<div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap">' +
      Charts.renderRingGauge(sum.acc || 0, 100, '%' + Math.round(sum.acc || 0), 'Başarı', sum.acc >= 75 ? 'var(--success)' : sum.acc >= 55 ? 'var(--warning)' : 'var(--danger)', 118) +
      '<div style="flex:1;min-width:240px">' +
      '<h3 class="card-title" style="font-size:1.3rem">Test Tamamlandı! 🎉</h3>' +
      '<p class="muted" style="margin:6px 0 12px 0;font-size:0.9rem">' + esc(coachText) + '</p>' +
      '<div class="chip-group">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="practice-new-quiz">↻ Yeni Test Oluştur</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="practice-go-analysis">🧠 Detaylı Analize Git</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="practice-regen-plan">📅 Programı Yenile</button>' +
      '</div></div></div>' +
      '<div class="grid-4" style="margin-top:16px">' +
      '<div class="kpi-tile"><div class="kpi-label">Net</div><div class="kpi-value tabular text-accent">' + fmtNum(sum.net, 2) + '</div><div class="kpi-foot">' + sum.totalQ + ' soru</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Doğru / Yanlış / Boş</div><div class="kpi-value tabular">' + sum.correct + ' / ' + sum.wrong + ' / ' + sum.blank + '</div><div class="kpi-foot">Otomatik kaydedildi</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Toplam Süre</div><div class="kpi-value tabular">' + fmtMMSS(s.elapsedSec) + '</div><div class="kpi-foot">~' + sum.totalMin + ' dk</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Soru Hızı</div><div class="kpi-value tabular">' + Math.round(sum.avgSec) + ' sn</div><div class="kpi-foot">İdeal AGS: ~82 sn</div></div>' +
      '</div></div>' +
      '<div class="card"><div class="card-header"><h3 class="card-title">Konu Bazlı Test Karnesi</h3></div><div class="coach-list">' + topicRows + '</div></div>' +
      '<div class="card"><div class="card-header"><h3 class="card-title">Soru İncelemesi ve Çözümler</h3></div><div class="coach-list">' + reviewCards + '</div></div>'
    );
  }

  // ========= SUB-TAB 2: PDF + OPTICAL FORM =========
  function renderPdfOptical(state) {
    const p = stateUI.pdf;
    const subOpts = state.subjects.map((s) =>
      '<option value="' + esc(s.id) + '"' + (p.subjectId === s.id ? ' selected' : '') + '>' + esc(s.shortName) + '</option>'
    ).join('');
    const selSub = Store.getSubject(p.subjectId) || state.subjects[0];
    const topOpts = selSub.topics.map((t) =>
      '<option value="' + esc(t.id) + '"' + (p.topicId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'
    ).join('');
    const pubOpts = getUniqueSources(state).map((src) =>
      '<option value="' + esc(src) + '"' + (p.publisher === src ? ' selected' : '') + '>' + esc(src) + '</option>'
    ).join('');

    const markedCount = Object.keys(p.answers).filter((k) => p.answers[k]).length;
    const rowsHtml = [];
    for (let i = 1; i <= p.count; i++) {
      const picked = p.answers[i] || '';
      const gradedRow = p.graded && p.graded.rows ? p.graded.rows[i - 1] : null;
      const bubbles = LETTERS.map((ltr) => {
        const cls = ['opt-bubble'];
        if (picked === ltr) cls.push('filled');
        if (gradedRow) {
          if (ltr === gradedRow.correctKey) cls.push('key-correct');
          if (picked === ltr && picked !== gradedRow.correctKey) cls.push('key-wrong');
        }
        return '<button type="button" class="' + cls.join(' ') + '" data-action="practice-opt-pick" data-q="' + i + '" data-ltr="' + ltr + '">' + ltr + '</button>';
      }).join('');
      const badge = gradedRow
        ? (gradedRow.status === 'correct' ? '<span class="pill-mini pill-success">✓</span>'
          : gradedRow.status === 'wrong' ? '<span class="pill-mini pill-danger">' + gradedRow.correctKey + '</span>'
          : '<span class="pill-mini">' + (gradedRow.correctKey || '—') + '</span>')
        : '';
      rowsHtml.push(
        '<div class="opt-row">' +
        '<span class="opt-num tabular">' + i + '</span>' +
        '<div class="opt-bubbles">' + bubbles + '</div>' +
        '<span class="opt-res">' + badge + '</span>' +
        '</div>'
      );
    }

    const leftPane = !p.onlyOptical ? (
      '<div class="card pdf-pane">' +
      '<div class="card-header" style="margin-bottom:8px">' +
      '<div style="min-width:0"><h3 class="card-title">📄 PDF Görüntüleyici</h3>' +
      '<div class="card-sub">' + (p.fileName ? esc(p.fileName) : 'Kendi yasal PDF\'ini seç (sadece cihazında açılır, hiçbir yere yüklenmez)') + '</div></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<label class="btn btn-primary btn-xs" style="cursor:pointer">📂 PDF Seç<input type="file" accept="application/pdf,.pdf" data-action="practice-pdf-file" style="display:none"></label>' +
      (p.url ? '<a class="btn btn-secondary btn-xs" href="' + esc(p.url) + '" target="_blank" rel="noopener">↗ Yeni Sekme</a>' : '') +
      (p.url ? '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="practice-pdf-close">Kapat</button>' : '') +
      '</div></div>' +
      (p.url
        ? '<iframe class="pdf-frame" src="' + esc(p.url) + '" title="PDF"></iframe>' +
          '<div class="muted" style="font-size:0.75rem;margin-top:6px">iPad Safari\'de çok sayfalı PDF tek sayfa görünürse <strong>↗ Yeni Sekme</strong> butonuyla açıp iPadOS Split View ile yan yana çözebilirsin.</div>'
        : '<div class="empty-state" style="min-height:360px;justify-content:center">' +
          '<div class="e-ico">📑</div>' +
          '<div style="font-weight:700;color:var(--text)">Bilgisayar veya iPad\'indeki PDF\'i Burada Aç</div>' +
          '<p style="max-width:340px;margin:0;font-size:0.86rem">Pegem, Benim Hocam, İndeks Akademi veya kendi deneme PDF\'lerini seçip sağdaki akıllı optik formda işaretleyebilirsin. Fiziksel kitaptan çözüyorsan "Sadece Optik" modunu kullan.</p>' +
          '<label class="btn btn-primary btn-sm" style="cursor:pointer">📂 PDF Dosyası Seç<input type="file" accept="application/pdf,.pdf" data-action="practice-pdf-file" style="display:none"></label>' +
          '</div>') +
      '</div>'
    ) : '';

    const gradedPanel = p.graded ? (
      '<div class="q-explanation ' + (p.graded.acc >= 75 ? 'ok' : 'bad') + '" style="margin-top:10px">' +
      '<div class="live-preview-strip" style="background:transparent;padding:2px 0">' +
      '<div class="lp-item"><div class="lp-label">DOĞRU</div><div class="lp-val tabular text-success">' + p.graded.correct + '</div></div>' +
      '<div class="lp-item"><div class="lp-label">YANLIŞ</div><div class="lp-val tabular text-danger">' + p.graded.wrong + '</div></div>' +
      '<div class="lp-item"><div class="lp-label">BOŞ</div><div class="lp-val tabular">' + p.graded.blank + '</div></div>' +
      '<div class="lp-item"><div class="lp-label">NET</div><div class="lp-val tabular">' + fmtNum(p.graded.net, 2) + '</div></div>' +
      '<div class="lp-item"><div class="lp-label">BAŞARI</div><div class="lp-val tabular">%' + Math.round(p.graded.acc || 0) + '</div></div>' +
      '</div>' +
      '<div class="form-label" style="margin:8px 0 4px 0">Hata Nedenleri (opsiyonel)</div>' +
      '<div class="chip-group">' + Curriculum.ERROR_TAGS.map((t) =>
        '<button type="button" class="chip-btn' + (p.errorTags.includes(t.id) ? ' active-danger' : '') + '" data-action="practice-opt-tag" data-tag="' + t.id + '">' + esc(t.short) + '</button>'
      ).join('') + '</div>' +
      '<input type="text" placeholder="Kısa not (ör. Test 4, son 5 soruda süre bitti)" data-practice-opt="note" value="' + esc(p.note) + '" style="margin-top:8px">' +
      '<button type="button" class="btn btn-primary btn-block" style="margin-top:10px" data-action="practice-opt-save"' + (p.saved ? ' disabled' : '') + '>' +
      (p.saved ? '✅ Analize & Soru Günlüğüne Kaydedildi' : '📊 Analize & Soru Günlüğüne Kaydet') + '</button>' +
      '</div>'
    ) : '';

    const div = Number(state.settings.wrongPenaltyDivisor) || 0;
    const scanner = window.AGS.PdfScanner;
    const scanSum = p.scanResult && scanner
      ? scanner.summarize(p.scanResult, p.count, div, p.manualAdj)
      : null;

    let scanResultHtml = '';
    if (p.scanResult && scanSum) {
      const thumbsHtml = (p.scanResult.pages || []).map((pg) => {
        const pgMarks = (p.scanResult.marks || []).filter((m) => m.page === pg.pageNum);
        const overlays = pgMarks.map((m) => {
          const sym = m.type === 'correct' ? '✓' : (m.type === 'wrong' ? '✗' : '–');
          return (
            '<button type="button" class="scan-box ' + m.type + '"' +
            ' data-action="practice-scan-cycle-mark" data-mid="' + esc(m.id) + '"' +
            ' style="left:' + (m.x * 100).toFixed(2) + '%;top:' + (m.y * 100).toFixed(2) + '%;width:' + (m.w * 100).toFixed(2) + '%;height:' + (m.h * 100).toFixed(2) + '%"' +
            ' title="Değiştirmek için dokun: Doğru → Yanlış → Yok Say">' +
            '<span class="scan-box-tag">' + sym + '</span></button>'
          );
        }).join('');
        const cCount = pgMarks.filter((m) => m.type === 'correct').length;
        const wCount = pgMarks.filter((m) => m.type === 'wrong').length;
        return (
          '<div class="scan-page-card">' +
          '<div class="scan-page-head"><span>Sayfa ' + pg.pageNum + '</span>' +
          '<span class="tabular" style="font-size:0.74rem"><strong class="text-success">' + cCount + '✓</strong> • <strong class="text-danger">' + wCount + '✗</strong></span></div>' +
          '<div class="scan-thumb-wrap"><img src="' + esc(pg.thumbUrl) + '" alt="Sayfa ' + pg.pageNum + '">' + overlays + '</div>' +
          '</div>'
        );
      }).join('');

      const coachAdvice = scanSum.total > 0
        ? (scanSum.acc < 60
          ? 'Bu testte %' + Math.round(scanSum.acc) + ' başarı görünüyor. Doğrudan yeni teste geçmek yerine konu özetine dönüp yanlış yaptığın soruları incelemeni öneririm.'
          : scanSum.acc < 78
          ? 'Güzel gelişim (%' + Math.round(scanSum.acc) + '). Hata nedeni etiketlerini seçersen koçun bir sonraki haftalık programında tam bu eksiğe odaklanacak.'
          : 'Harika sonuç (%' + Math.round(scanSum.acc) + ')! Bu konuyu net deposu yapmak için 10 gün sonra kısa bir tekrar testi yeterli.')
        : '';

      scanResultHtml = (
        '<div class="scan-results-box">' +
        (p.scanResult.offlineNotice ? '<div class="topic-tip-box" style="border:1px solid var(--warning)">⚠️ ' + esc(p.scanResult.offlineNotice) + '</div>' : '') +
        (p.scanResult.pageCount > p.scanResult.scannedPages
          ? '<div class="muted" style="font-size:0.78rem">ℹ️ Performans için ilk ' + p.scanResult.scannedPages + ' / ' + p.scanResult.pageCount + ' sayfa tarandı.</div>' : '') +
        '<div class="live-preview-strip">' +
        '<div class="lp-item"><div class="lp-label">DOĞRU (✓)</div><div class="lp-val tabular text-success">' + scanSum.correct + '</div>' +
        '<div class="scan-nudge-row"><button type="button" class="step-btn" data-action="practice-scan-nudge" data-k="correct" data-d="-1">-1</button><button type="button" class="step-btn" data-action="practice-scan-nudge" data-k="correct" data-d="1">+1</button></div></div>' +
        '<div class="lp-item"><div class="lp-label">YANLIŞ (✗)</div><div class="lp-val tabular text-danger">' + scanSum.wrong + '</div>' +
        '<div class="scan-nudge-row"><button type="button" class="step-btn" data-action="practice-scan-nudge" data-k="wrong" data-d="-1">-1</button><button type="button" class="step-btn" data-action="practice-scan-nudge" data-k="wrong" data-d="1">+1</button></div></div>' +
        '<div class="lp-item"><div class="lp-label">BOŞ</div><div class="lp-val tabular">' + scanSum.blank + '</div><div class="muted" style="font-size:0.7rem">Toplam: ' + scanSum.total + '</div></div>' +
        '<div class="lp-item"><div class="lp-label">NET</div><div class="lp-val tabular">' + fmtNum(scanSum.net, 2) + '</div><div class="muted" style="font-size:0.7rem">%' + Math.round(scanSum.acc) + '</div></div>' +
        '</div>' +
        (thumbsHtml
          ? '<div><div class="form-label" style="margin-bottom:6px">Sayfa Önizlemesi — Yanlış algılanan bir kutucuğa dokunarak değiştir (✓ Doğru → ✗ Yanlış → Yok Say)</div>' +
            '<div class="scan-thumbs-grid">' + thumbsHtml + '</div></div>'
          : '<div class="empty-inline">Metin tabanlı taramada ' + scanSum.rawC + '✓ ve ' + scanSum.rawW + '✗ bulundu. Gerekirse yukarıdaki -1/+1 butonlarıyla düzelt.</div>') +
        '<div class="form-field"><label class="form-label">Hata Nedenleri (analiz & program için opsiyonel)</label>' +
        '<div class="chip-group">' + Curriculum.ERROR_TAGS.map((t) =>
          '<button type="button" class="chip-btn' + (p.errorTags.includes(t.id) ? ' active-danger' : '') + '" data-action="practice-opt-tag" data-tag="' + t.id + '">' + esc(t.short) + '</button>'
        ).join('') + '</div></div>' +
        '<input type="text" placeholder="Not (ör. Pegem Test 3, Apple Pencil taraması)" data-practice-opt="note" value="' + esc(p.note) + '">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-primary" style="flex:1" data-action="practice-scan-save"' + (p.scanSaved ? ' disabled' : '') + '>' +
        (p.scanSaved ? '✅ Analize & Soru Günlüğüne Kaydedildi' : '📊 Tarama Sonucunu Analize & Günlüğe Kaydet') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm text-danger" data-action="practice-scan-clear">Temizle</button>' +
        '</div>' +
        (p.scanSaved
          ? '<div class="q-explanation ok"><strong>🧠 Koç Önerisi:</strong> ' + esc(coachAdvice) +
            '<div class="chip-group" style="margin-top:8px">' +
            '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-go-analysis">🧠 Detaylı Analize Git</button>' +
            '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-regen-plan">📅 Programı Yenile</button>' +
            '</div></div>'
          : '') +
        '</div>'
      );
    }

    const scanPanel = (
      '<div class="card scan-card">' +
      '<div class="card-header" style="margin-bottom:10px">' +
      '<div><h3 class="card-title">🤖 Otomatik PDF ✓ (Tik) / ✗ (Çarpı) Tarayıcı</h3>' +
      '<div class="card-sub">Apple Pencil, GoodNotes, Notability veya PDF Markup ile işaretlenmiş PDF\'teki doğru, yanlış ve boşları otomatik tespit eder</div></div>' +
      (p.scanning ? '<span class="pill pill-accent" id="pdfScanProgressText">' + esc(p.scanProgress || 'Taranıyor...') + '</span>' : '') +
      '</div>' +
      '<div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end">' +
      '<div class="form-field"><label class="form-label">Tarama Modu</label>' +
      '<select data-practice-opt="scanMode">' +
      '<option value="auto"' + (p.scanMode === 'auto' ? ' selected' : '') + '>Otomatik (Renkli Kalem + İşaretler)</option>' +
      '<option value="color"' + (p.scanMode === 'color' ? ' selected' : '') + '>Sadece Yeşil ✓ / Kırmızı ✗</option>' +
      '<option value="mono"' + (p.scanMode === 'mono' ? ' selected' : '') + '>Siyah / Tek Renk Kalem (Kenarlar)</option>' +
      '</select></div>' +
      '<div class="form-field"><label class="form-label">Hassasiyet</label>' +
      '<select data-practice-opt="scanSensitivity">' +
      '<option value="low"' + (p.scanSensitivity === 'low' ? ' selected' : '') + '>Düşük (Daha Az Gürültü)</option>' +
      '<option value="medium"' + (p.scanSensitivity === 'medium' ? ' selected' : '') + '>Orta (Önerilen)</option>' +
      '<option value="high"' + (p.scanSensitivity === 'high' ? ' selected' : '') + '>Yüksek (Silik Kalem)</option>' +
      '</select></div>' +
      '<div class="form-field"><button type="button" class="btn btn-primary btn-block" data-action="practice-scan-run"' + (p.scanning || !p.fileObj ? ' disabled' : '') + '>' +
      (p.scanning ? '⏳ Taranıyor...' : (p.fileObj ? '🔍 ✓ / ✗ İşaretlerini Otomatik Tara' : 'Önce PDF Seç')) +
      '</button></div>' +
      '</div>' +
      (!p.fileObj ? '<div class="muted" style="font-size:0.78rem;margin-top:8px">💡 Aşağıdan PDF dosyanı seçtikten sonra bu buton aktif olur. Ayrıca el işaretlerinle beraber toplam soru sayısını üstteki "Soru Sayısı" alanından belirleyebilirsin (Boş sayısı otomatik hesaplanır).</div>' : '') +
      scanResultHtml +
      '</div>'
    );

    return (
      '<div class="card">' +
      '<div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">' +
      '<div class="form-field"><label class="form-label">Yayınevi / Kaynak</label><select data-practice-opt="publisher">' + pubOpts + '</select></div>' +
      (p.publisher === 'Diğer / Kendi Notlarım' ? '<div class="form-field"><label class="form-label">Özel Kaynak Adı</label><input type="text" data-practice-opt="customSource" placeholder="Ör. X Yayınları Deneme 3" value="' + esc(p.customSource) + '"></div>' : '') +
      '<div class="form-field"><label class="form-label">Ders</label><select data-practice-opt="subjectId">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Konu</label><select data-practice-opt="topicId">' + topOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Toplam Soru Sayısı</label><select data-practice-opt="count">' +
      [10, 15, 20, 25, 30, 40, 50, 60, 80, 100].map((n) => '<option value="' + n + '"' + (Number(p.count) === n ? ' selected' : '') + '>' + n + ' Soru</option>').join('') +
      '</select></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap">' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<span class="pill pill-accent tabular" id="optStopwatchDisplay">' + fmtMMSS(p.elapsedSec) + '</span>' +
      '<button type="button" class="btn btn-secondary btn-xs" id="optTimerToggleBtn" data-action="practice-opt-timer">' + (p.running ? '⏸ Duraklat' : '▶ Süre Başlat') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-xs" data-action="practice-opt-timer-reset">↺ Sıfırla</button>' +
      '</div>' +
      (p.fileObj ? '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-extract-from-open-pdf">📥 Soruları Sisteme Çıkar</button>' : '') +
      '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-opt-toggle-only">' + (p.onlyOptical ? '📄 PDF Panelini Göster' : '📖 Sadece Optik Mod') + '</button>' +
      '</div></div>' +
      scanPanel +
      '<div class="' + (p.onlyOptical ? '' : 'pdf-opt-split') + '">' +
      leftPane +
      '<div class="card opt-pane">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 class="card-title">Akıllı Optik Form</h3><div class="card-sub tabular">' + markedCount + ' / ' + p.count + ' işaretlendi</div></div>' +
      '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="practice-opt-clear">Temizle</button></div>' +
      '<div class="opt-sheet">' + rowsHtml.join('') + '</div>' +
      '<div class="form-field" style="margin-top:12px">' +
      '<label class="form-label">Cevap Anahtarını Yapıştır (ör. ABCDE BDACE... veya 1-A 2-C 3-B...)</label>' +
      '<textarea rows="2" data-practice-opt="keyText" placeholder="ABCDE...">' + esc(p.keyText) + '</textarea>' +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-block" style="margin-top:8px" data-action="practice-opt-grade">✅ Optiği Oku & Hesapla</button>' +
      gradedPanel +
      '</div></div>'
    );
  }

  // ========= SUB-TAB 3: PDF -> QUESTION BANK + ADD / IMPORT =========
  async function runPdfExtraction(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && (/\.pdf$/i.test(f.name) || f.type === 'application/pdf'));
    if (!files.length) {
      toast('Lütfen en az 1 PDF dosyası seç.');
      return;
    }
    const scanner = window.AGS.PdfScanner;
    if (!scanner || typeof scanner.extractQuestionsFromPdf !== 'function') {
      toast('PDF çıkarıcı modülü yüklenemedi.');
      return;
    }
    const d = stateUI.importDraft;
    d.pdfExtracting = true;
    d.pdfProgress = 'Hazırlanıyor...';
    d.extractedItems = [];
    d.extractStats = null;
    d.previewKeyText = '';
    rerender();

    let combined = [];
    let keyFoundTotal = 0;
    let likelyScannedAny = false;
    let offlineError = '';

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        const res = await scanner.extractQuestionsFromPdf(
          f,
          {
            subjectId: d.subjectId,
            topicId: d.topicId,
            source: d.source,
            examStyle: d.examStyle,
            difficulty: d.difficulty,
            autoClassify: d.autoClassify,
            maxPages: 60
          },
          (prog) => {
            d.pdfProgress = '(' + (i + 1) + '/' + files.length + ') ' + f.name + ' • Sayfa ' + prog.page + '/' + prog.total;
            const el = document.getElementById('pdfExtractProgressText');
            if (el) el.textContent = d.pdfProgress;
          }
        );
        if (!res.ok) {
          offlineError = res.message || 'PDF.js yüklenemedi.';
          break;
        }
        if (res.isLikelyScannedImage && res.questions.length === 0) {
          likelyScannedAny = true;
        }
        keyFoundTotal += res.answerKeyFoundCount || 0;
        combined = combined.concat(res.questions || []);
      } catch (err) {
        console.error('PDF extract error:', err);
        toast(f.name + ' okunurken hata oluştu.');
      }
    }

    d.pdfExtracting = false;
    d.pdfProgress = '';
    d.extractedItems = combined;
    d.extractStats = {
      filesCount: files.length,
      totalExtracted: combined.length,
      keyFoundCount: keyFoundTotal,
      likelyScanned: likelyScannedAny,
      offlineError
    };

    if (offlineError) {
      toast(offlineError);
    } else if (combined.length > 0) {
      const ready = combined.filter((q) => q.answer >= 0 && q.answer <= 4).length;
      toast(combined.length + ' soru çıkarıldı! (' + ready + ' cevabı hazır)');
    } else if (likelyScannedAny) {
      toast('Bu PDF taranmış görüntü (fotoğraf) tabanlı; PDF + Optik Form ile çözebilirsin.');
    } else {
      toast('Standart A–E soru yapısı bulunamadı. Toplu Metin veya Optik Form kullanabilirsin.');
    }
    rerender();
  }

  function renderImport(state) {
    const d = stateUI.importDraft;
    const subOpts = state.subjects.map((s) =>
      '<option value="' + esc(s.id) + '"' + (d.subjectId === s.id ? ' selected' : '') + '>' + esc(s.shortName) + '</option>'
    ).join('');
    const selSub = Store.getSubject(d.subjectId) || state.subjects[0];
    const topOpts = selSub.topics.map((t) =>
      '<option value="' + esc(t.id) + '"' + (d.topicId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'
    ).join('');
    const pubOpts = getUniqueSources(state).map((src) =>
      '<option value="' + esc(src) + '"' + (d.source === src ? ' selected' : '') + '>' + esc(src) + '</option>'
    ).join('');

    const allCustomSources = Array.from(new Set((state.customQuestions || []).map((q) => q.source).filter(Boolean)));
    const customList = (state.customQuestions || []).filter((q) => {
      if (d.filterSubject && q.subjectId !== d.filterSubject) return false;
      if (d.filterSource !== 'all' && q.source !== d.filterSource) return false;
      return true;
    });

    // Build PDF Extraction Preview Section
    let previewHtml = '';
    if (d.extractStats && d.extractStats.offlineError) {
      previewHtml = '<div class="topic-tip-box" style="margin-top:12px;border:1px solid var(--warning)">⚠️ ' + esc(d.extractStats.offlineError) + '</div>';
    } else if (d.extractStats && d.extractedItems.length === 0) {
      previewHtml = (
        '<div class="q-explanation bad" style="margin-top:12px">' +
        '<strong>' + (d.extractStats.likelyScanned ? '📸 Bu PDF taranmış görüntü (resim) olarak görünüyor.' : '⚠️ Otomatik soru ayrıştırılamadı.') + '</strong>' +
        '<div style="font-size:0.86rem;margin:6px 0">Taranmış/fotoğraflı PDF\'lerde metin katmanı olmadığı için doğrudan metin çıkarılamaz; ama onu yine <strong>PDF + Optik Form</strong> (veya ✓/✗ Otomatik Tarayıcı) ile anında çözüp analiz edebilirsin!</div>' +
        '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-subtab" data-tab="pdf">📄 PDF + Optik Form\'a Geç</button>' +
        '</div>'
      );
    } else if (d.extractedItems.length > 0) {
      const selectedItems = d.extractedItems.filter((x) => x.selected);
      const readyItems = selectedItems.filter((x) => x.answer >= 0 && x.answer <= 4);
      const missingCount = selectedItems.length - readyItems.length;

      const cards = d.extractedItems.slice(0, 60).map((q) => {
        const s = Store.getSubject(q.subjectId);
        const t = Store.getTopic(q.subjectId, q.topicId);
        const ansBtns = LETTERS.map((ltr, idx) =>
          '<button type="button" class="ext-ans-btn' + (q.answer === idx ? ' active' : '') + '"' +
          ' data-action="practice-extract-set-ans" data-tid="' + esc(q.tempId) + '" data-ans="' + idx + '">' + ltr + '</button>'
        ).join('');
        return (
          '<div class="extract-item-card' + (!q.selected ? ' muted-card' : '') + (q.answer < 0 ? ' missing-ans' : '') + '">' +
          '<div class="coach-item-top">' +
          '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700">' +
          '<input type="checkbox" style="width:18px;height:18px;min-height:18px" data-action="practice-extract-toggle" data-tid="' + esc(q.tempId) + '"' + (q.selected ? ' checked' : '') + '>' +
          '<span>Soru ' + q.num + '</span>' +
          '</label>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
          '<span class="pill-mini" style="background:var(--surface-3);color:var(--text)">' + esc(s ? s.shortName : q.subjectId) + '</span>' +
          (t ? '<span class="pill-mini">' + esc(t.name) + '</span>' : '') +
          (q.answer < 0 ? '<span class="pill-mini pill-danger">Cevap Eksik</span>' : '<span class="pill-mini pill-success">Cevap: ' + LETTERS[q.answer] + '</span>') +
          '</div></div>' +
          '<div style="font-size:0.88rem;line-height:1.45;margin:6px 0">' + esc(q.stem) + '</div>' +
          '<div class="muted" style="font-size:0.78rem;margin-bottom:8px">' +
          q.options.map((op, i) => '<strong>' + LETTERS[i] + ')</strong> ' + esc(op.slice(0, 70))).join(' &nbsp;•&nbsp; ') +
          '</div>' +
          '<div class="extract-ans-pills"><span class="muted" style="font-size:0.75rem;font-weight:700">Cevap:</span>' + ansBtns + '</div>' +
          '</div>'
        );
      }).join('');

      previewHtml = (
        '<div class="scan-results-box">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<div><strong>' + d.extractedItems.length + ' soru çıkarıldı</strong> • <span class="text-success">' + readyItems.length + ' hazır</span>' +
        (missingCount > 0 ? ' • <span class="text-danger">' + missingCount + ' sorunun cevabı eksik</span>' : '') +
        '</div>' +
        '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="practice-extract-clear">Önizlemeyi Temizle</button>' +
        '</div>' +
        '<div class="extract-key-bar">' +
        '<input type="text" data-practice-import="previewKeyText" placeholder="Eksik cevaplar varsa cevap anahtarını yapıştır (ör. ABCDE... veya 1-A 2-C...)" value="' + esc(d.previewKeyText) + '">' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="practice-extract-apply-key">🔑 Cevapları Eşle</button>' +
        '</div>' +
        '<div class="extract-preview-list">' + cards + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-primary" data-action="practice-extract-commit"' + (readyItems.length === 0 ? ' disabled' : '') + '>📥 Soru Sistemine Ekle (' + readyItems.length + ' Soru)</button>' +
        '<button type="button" class="btn btn-success" data-action="practice-extract-commit-play"' + (readyItems.length === 0 ? ' disabled' : '') + '>▶ Kaydet ve Hemen Testi Başlat!</button>' +
        '</div></div>'
      );
    }

    const extractHero = (
      '<div class="card extract-hero-card">' +
      '<div class="card-header" style="margin-bottom:10px">' +
      '<div><h3 class="card-title">📥 PDF\'ten Otomatik Soru Çıkar (iPad Dosyalarından)</h3>' +
      '<div class="card-sub">Kendi cihazındaki Pegem, Benim Hocam, İndeks, ÖSYM vb. PDF\'leri seç — 2 sütunlu sınav sayfalarını ve cevap anahtarını %100 cihazında okuyup doğrudan <strong>Test Stüdyosu</strong>\'na ekler. Hiçbir yere yüklenmez!</div></div>' +
      (d.pdfExtracting ? '<span class="pill pill-accent" id="pdfExtractProgressText">' + esc(d.pdfProgress || 'Okunuyor...') + '</span>' : '') +
      '</div>' +
      '<div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' +
      '<div class="form-field"><label class="form-label">Yayınevi / Kaynak</label><select data-practice-import="source">' + pubOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Sınav Türü</label><select data-practice-import="examStyle">' +
      ['AGS Tarzı', 'KPSS Tarzı', 'TYT/AYT Tarzı', 'ÖABT Tarzı'].map((st) => '<option value="' + st + '"' + (d.examStyle === st ? ' selected' : '') + '>' + st + '</option>').join('') +
      '</select></div>' +
      '<div class="form-field"><label class="form-label">Varsayılan Ders</label><select data-practice-import="subjectId">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Varsayılan Konu</label><select data-practice-import="topicId">' + topOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Zorluk</label><select data-practice-import="difficulty">' +
      '<option value="temel"' + (d.difficulty === 'temel' ? ' selected' : '') + '>Temel</option>' +
      '<option value="orta"' + (d.difficulty === 'orta' ? ' selected' : '') + '>Orta</option>' +
      '<option value="zor"' + (d.difficulty === 'zor' ? ' selected' : '') + '>Zor</option>' +
      '</select></div></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:12px;flex-wrap:wrap">' +
      '<label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.86rem;cursor:pointer">' +
      '<input type="checkbox" style="width:18px;height:18px;min-height:18px" data-practice-import="autoClassify"' + (d.autoClassify ? ' checked' : '') + '>' +
      '<span>🧠 Karışık PDF için ders ve konuyu otomatik tahmin et</span></label>' +
      '<label class="btn btn-primary" style="cursor:pointer">' +
      (d.pdfExtracting ? '⏳ Çıkarılıyor...' : '📂 1 veya Çoklu PDF Seç ve Soruları Çıkar') +
      '<input type="file" accept="application/pdf,.pdf" multiple data-action="practice-extract-pdfs"' + (d.pdfExtracting ? ' disabled' : '') + ' style="display:none"></label>' +
      '</div>' +
      previewHtml +
      '</div>'
    );

    const libHtml = customList.length ? customList.slice(0, 30).map((q) => {
      const s = Store.getSubject(q.subjectId);
      const t = Store.getTopic(q.subjectId, q.topicId);
      return (
        '<div class="coach-item">' +
        '<div class="coach-item-top">' +
        '<div style="flex:1"><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:3px">' +
        '<span class="pill-mini" style="background:var(--surface-3);color:var(--text)">' + esc(s ? s.shortName : '') + '</span>' +
        (t ? '<span class="pill-mini">' + esc(t.name) + '</span>' : '') +
        '<span class="pill-mini pill-accent">' + esc(q.source) + '</span>' +
        '<span class="pill-mini pill-success">Cevap: ' + LETTERS[q.answer] + '</span></div>' +
        '<div style="font-size:0.88rem;font-weight:600">' + esc(q.stem.slice(0, 160)) + (q.stem.length > 160 ? '...' : '') + '</div></div>' +
        '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="practice-del-custom" data-id="' + esc(q.id) + '">Sil</button>' +
        '</div></div>'
      );
    }).join('') : '<div class="empty-inline">Henüz bu filtrede eklediğin soru yok. Yukarıdan PDF seçerek anında doldurabilirsin.</div>';

    return (
      extractHero +
      '<section class="grid-2">' +
      '<div class="card">' +
      '<h3 class="card-title" style="margin-bottom:12px">Tek Soru Ekle</h3>' +
      '<form class="form-grid" data-form="practice-add-single">' +
      '<div class="form-field"><label class="form-label">Ders</label><select name="subjectId" data-practice-import="subjectId">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Konu</label><select name="topicId">' + topOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Yayınevi / Kaynak</label><select name="source">' + pubOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Zorluk</label><select name="difficulty"><option value="temel">Temel</option><option value="orta" selected>Orta</option><option value="zor">Zor</option></select></div>' +
      '<div class="form-field full"><label class="form-label">Soru Metni</label><textarea name="stem" rows="3" required placeholder="Soruyu buraya yaz..."></textarea></div>' +
      LETTERS.map((l) => '<div class="form-field"><label class="form-label">' + l + ' Şıkkı</label><input type="text" name="opt' + l + '" required></div>').join('') +
      '<div class="form-field"><label class="form-label">Doğru Cevap</label><select name="answer">' + LETTERS.map((l, i) => '<option value="' + i + '">' + l + '</option>').join('') + '</select></div>' +
      '<div class="form-field full"><label class="form-label">Çözüm Açıklaması (isteğe bağlı)</label><textarea name="explanation" rows="2" placeholder="Çözüm mantığını kısaca yaz..."></textarea></div>' +
      '<div class="form-field full"><button type="submit" class="btn btn-primary">+ Kütüphaneme Ekle</button></div>' +
      '</form></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="card-header" style="margin-bottom:0"><div><h3 class="card-title">Toplu Metin / JSON İçe Aktar</h3><div class="card-sub">Kendi notlarını veya hazırladığın testleri tek seferde yapıştır</div></div>' +
      '<button type="button" class="btn btn-secondary btn-xs" data-action="practice-fill-sample">Örnek Şablon</button></div>' +
      '<textarea rows="9" data-practice-import="bulkText" placeholder="Soru metni...&#10;A) ...&#10;B) ...&#10;C) ...&#10;D) ...&#10;E) ...&#10;Cevap: B&#10;Açıklama: ...">' + esc(d.bulkText) + '</textarea>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-primary" data-action="practice-import-bulk">📥 Metinden Aktar</button>' +
      '<label class="btn btn-secondary" style="cursor:pointer">📂 JSON Dosyası Yükle<input type="file" accept="application/json,.json" data-action="practice-import-json" style="display:none"></label>' +
      '</div>' +
      '<div class="topic-tip-box">ℹ️ Yüklediğin tüm sorular %100 özeldir ve yalnızca kendi cihazındaki <code>localStorage</code>\'da saklanır.</div>' +
      '</div></section>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Kendi Soru Kütüphanem (' + (state.customQuestions || []).length + ' soru)</h3><div class="card-sub">Yayınevi veya derse göre filtreleyip doğrudan çöz</div></div>' +
      (customList.length ? '<button type="button" class="btn btn-primary btn-sm" data-action="practice-launch-custom">▶ Bu Filtreyle Çöz (' + customList.length + ')</button>' : '') +
      '</div>' +
      '<div class="filter-bar" style="margin-bottom:12px">' +
      '<select data-practice-import="filterSource"><option value="all">Tüm Yayınevleri</option>' +
      allCustomSources.map((src) => '<option value="' + esc(src) + '"' + (d.filterSource === src ? ' selected' : '') + '>' + esc(src) + '</option>').join('') +
      '</select>' +
      '<select data-practice-import="filterSubject"><option value="">Tüm Dersler</option>' +
      state.subjects.map((s) => '<option value="' + esc(s.id) + '"' + (d.filterSubject === s.id ? ' selected' : '') + '>' + esc(s.shortName) + '</option>').join('') +
      '</select></div>' +
      '<div class="coach-list">' + libHtml + '</div></div>'
    );
  }

  function render(state, analysis) {
    let body = '';
    if (stateUI.subtab === 'quiz') {
      if (stateUI.session && stateUI.session.status === 'active') body = renderQuizRunner();
      else if (stateUI.session && stateUI.session.status === 'finished') body = renderQuizResults();
      else body = renderQuizLobby(state, analysis);
    } else if (stateUI.subtab === 'pdf') {
      body = renderPdfOptical(state);
    } else {
      body = renderImport(state);
    }
    return renderSubtabs(state) + body;
  }

  // ========= EVENT HANDLERS =========
  function handleClick(action, target) {
    if (action === 'practice-subtab') {
      stateUI.subtab = target.getAttribute('data-tab');
      rerender();
      return true;
    }
    if (action === 'practice-set-mode') {
      stateUI.setup.mode = target.getAttribute('data-mode');
      rerender();
      return true;
    }
    if (action === 'practice-set-count') {
      stateUI.setup.count = Number(target.getAttribute('data-val')) || 10;
      rerender();
      return true;
    }
    if (action === 'practice-set-feedback') {
      stateUI.setup.feedback = target.getAttribute('data-val');
      rerender();
      return true;
    }
    if (action === 'practice-start-quiz') {
      launchQuiz(stateUI.setup);
      return true;
    }
    if (action === 'practice-new-quiz') {
      stopQuizTimer();
      stateUI.session = null;
      rerender();
      return true;
    }
    if (action === 'practice-go-analysis') {
      stopQuizTimer();
      if (navigateCallback) navigateCallback('analysis');
      return true;
    }
    if (action === 'practice-regen-plan') {
      const state = Store.getState();
      const plan = window.AGS.Planner.generateWeeklyPlan(state, Analyzer.analyze(state));
      Store.setWeeklyPlan(plan);
      toast('Haftalık program son test analizine göre yenilendi! ✨');
      if (navigateCallback) navigateCallback('planner');
      return true;
    }
    if (action === 'practice-jump' && stateUI.session) {
      stateUI.session.index = Number(target.getAttribute('data-idx')) || 0;
      rerender();
      return true;
    }
    if (action === 'practice-prev' && stateUI.session) {
      stateUI.session.index = Math.max(0, stateUI.session.index - 1);
      rerender();
      return true;
    }
    if (action === 'practice-next' && stateUI.session) {
      stateUI.session.index = Math.min(stateUI.session.questions.length - 1, stateUI.session.index + 1);
      rerender();
      return true;
    }
    if (action === 'practice-pick' && stateUI.session) {
      const q = stateUI.session.questions[stateUI.session.index];
      const idx = Number(target.getAttribute('data-idx'));
      if (stateUI.session.feedback === 'instant' && stateUI.session.answers[q.id] !== undefined) return true;
      stateUI.session.answers[q.id] = idx;
      rerender();
      return true;
    }
    if (action === 'practice-clear-answer' && stateUI.session) {
      const q = stateUI.session.questions[stateUI.session.index];
      if (stateUI.session.feedback === 'instant' && stateUI.session.answers[q.id] !== undefined) {
        toast('Anında çözüm modunda cevaplanmış soru değiştirilemez.');
        return true;
      }
      delete stateUI.session.answers[q.id];
      rerender();
      return true;
    }
    if (action === 'practice-elim' && stateUI.session) {
      const q = stateUI.session.questions[stateUI.session.index];
      const idx = Number(target.getAttribute('data-idx'));
      const arr = stateUI.session.eliminated[q.id] || [];
      const pos = arr.indexOf(idx);
      if (pos === -1) arr.push(idx);
      else arr.splice(pos, 1);
      stateUI.session.eliminated[q.id] = arr;
      rerender();
      return true;
    }
    if (action === 'practice-flag' && stateUI.session) {
      const q = stateUI.session.questions[stateUI.session.index];
      stateUI.session.flagged[q.id] = !stateUI.session.flagged[q.id];
      rerender();
      return true;
    }
    if (action === 'practice-tag' && stateUI.session) {
      const qid = target.getAttribute('data-qid');
      const tag = target.getAttribute('data-tag');
      const arr = stateUI.session.errorTags[qid] || [];
      const pos = arr.indexOf(tag);
      if (pos === -1) arr.push(tag);
      else arr.splice(pos, 1);
      stateUI.session.errorTags[qid] = arr;
      target.classList.toggle('active-danger', pos === -1);
      return true;
    }
    if (action === 'practice-add-wrong-note' && stateUI.session) {
      const qid = target.getAttribute('data-qid');
      const q = stateUI.session.questions.find((x) => x.id === qid);
      if (q) {
        const topic = Store.getTopic(q.subjectId, q.topicId);
        if (topic) {
          const line = '• [' + Store.todayISO() + '] ' + (q.explanation || q.stem.slice(0, 90));
          const updated = topic.notes ? topic.notes + '\n' + line : line;
          Store.updateTopic(q.subjectId, q.topicId, { notes: updated, status: 'needs_review' });
          toast('Yanlış defterine eklendi ve "Tekrar Gerekli" işaretlendi! 📝');
        }
      }
      return true;
    }
    if (action === 'practice-finish') {
      finishQuiz();
      return true;
    }
    // PDF + Optical Form
    if (action === 'practice-pdf-close') {
      if (stateUI.pdf.url) {
        try { URL.revokeObjectURL(stateUI.pdf.url); } catch (e) {}
      }
      stateUI.pdf.url = null;
      stateUI.pdf.fileObj = null;
      stateUI.pdf.fileName = '';
      stateUI.pdf.scanResult = null;
      stateUI.pdf.manualAdj = { correct: 0, wrong: 0 };
      stateUI.pdf.scanSaved = false;
      rerender();
      return true;
    }
    if (action === 'practice-scan-run') {
      const p = stateUI.pdf;
      if (!p.fileObj || p.scanning) return true;
      const scanner = window.AGS.PdfScanner;
      if (!scanner) {
        toast('PDF tarayıcı modülü yüklenemedi.');
        return true;
      }
      p.scanning = true;
      p.scanProgress = 'Tarayıcı hazırlanıyor...';
      p.scanResult = null;
      p.manualAdj = { correct: 0, wrong: 0 };
      p.scanSaved = false;
      rerender();

      scanner.scanPdfFile(
        p.fileObj,
        { mode: p.scanMode, sensitivity: p.scanSensitivity, maxPages: 30 },
        (prog) => {
          p.scanProgress = 'Sayfa ' + prog.page + ' / ' + prog.total + ' taranıyor...';
          const el = document.getElementById('pdfScanProgressText');
          if (el) el.textContent = p.scanProgress;
        }
      ).then((res) => {
        p.scanning = false;
        p.scanProgress = '';
        p.scanResult = res;
        if (res.estimatedQuestionCount >= 5 && res.estimatedQuestionCount <= 100) {
          p.count = res.estimatedQuestionCount;
        }
        const div = Number(Store.getState().settings.wrongPenaltyDivisor) || 0;
        const s = scanner.summarize(res, p.count, div, p.manualAdj);
        toast('Tarama bitti: ' + s.correct + '✓ Doğru • ' + s.wrong + '✗ Yanlış • ' + s.blank + ' Boş');
        rerender();
      }).catch((err) => {
        p.scanning = false;
        p.scanProgress = '';
        console.error('PDF scan error:', err);
        toast('PDF taranırken hata oluştu. Lütfen şifresiz bir PDF dene.');
        rerender();
      });
      return true;
    }
    if (action === 'practice-scan-cycle-mark') {
      const mid = target.getAttribute('data-mid');
      const res = stateUI.pdf.scanResult;
      if (!res || !Array.isArray(res.marks)) return true;
      const m = res.marks.find((x) => x.id === mid);
      if (m) {
        m.type = m.type === 'correct' ? 'wrong' : (m.type === 'wrong' ? 'ignored' : 'correct');
        stateUI.pdf.scanSaved = false;
        rerender();
      }
      return true;
    }
    if (action === 'practice-scan-nudge') {
      const k = target.getAttribute('data-k');
      const d = Number(target.getAttribute('data-d')) || 0;
      if (k === 'correct' || k === 'wrong') {
        stateUI.pdf.manualAdj[k] = (Number(stateUI.pdf.manualAdj[k]) || 0) + d;
        stateUI.pdf.scanSaved = false;
        rerender();
      }
      return true;
    }
    if (action === 'practice-scan-clear') {
      stateUI.pdf.scanResult = null;
      stateUI.pdf.manualAdj = { correct: 0, wrong: 0 };
      stateUI.pdf.scanSaved = false;
      rerender();
      return true;
    }
    if (action === 'practice-scan-save') {
      const p = stateUI.pdf;
      const scanner = window.AGS.PdfScanner;
      if (!p.scanResult || !scanner || p.scanSaved) return true;
      const div = Number(Store.getState().settings.wrongPenaltyDivisor) || 0;
      const sum = scanner.summarize(p.scanResult, p.count, div, p.manualAdj);
      if (sum.correct + sum.wrong + sum.blank <= 0) {
        toast('Kaydedilecek soru bulunamadı.');
        return true;
      }
      const src = p.publisher === 'Diğer / Kendi Notlarım' && p.customSource.trim()
        ? p.customSource.trim()
        : p.publisher;
      Store.addQuestionLog({
        date: Store.todayISO(),
        subjectId: p.subjectId,
        topicId: p.topicId,
        correct: sum.correct,
        wrong: sum.wrong,
        blank: sum.blank,
        durationMin: p.elapsedSec > 0 ? Math.max(1, Math.round(p.elapsedSec / 60)) : 0,
        source: src,
        errorTags: p.errorTags.slice(),
        note: p.note || ('PDF ✓/✗ otomatik tarama (' + (p.fileName || 'dosya') + ')')
      });
      p.scanSaved = true;
      toast('PDF tarama sonucu analiz & günlüğe kaydedildi! 🎉');
      rerender();
      return true;
    }
    if (action === 'practice-opt-toggle-only') {
      stateUI.pdf.onlyOptical = !stateUI.pdf.onlyOptical;
      rerender();
      return true;
    }
    if (action === 'practice-opt-timer') {
      if (stateUI.pdf.running) {
        stopOptTimer();
        const btn = document.getElementById('optTimerToggleBtn');
        if (btn) btn.textContent = '▶ Devam Et';
      } else {
        startOptTimer();
      }
      return true;
    }
    if (action === 'practice-opt-timer-reset') {
      stopOptTimer();
      stateUI.pdf.elapsedSec = 0;
      const el = document.getElementById('optStopwatchDisplay');
      if (el) el.textContent = '00:00';
      const btn = document.getElementById('optTimerToggleBtn');
      if (btn) btn.textContent = '▶ Süre Başlat';
      return true;
    }
    if (action === 'practice-opt-pick') {
      const qn = Number(target.getAttribute('data-q'));
      const ltr = target.getAttribute('data-ltr');
      if (stateUI.pdf.answers[qn] === ltr) delete stateUI.pdf.answers[qn];
      else stateUI.pdf.answers[qn] = ltr;
      stateUI.pdf.graded = null;
      stateUI.pdf.saved = false;
      rerender();
      return true;
    }
    if (action === 'practice-opt-clear') {
      stateUI.pdf.answers = {};
      stateUI.pdf.graded = null;
      stateUI.pdf.saved = false;
      rerender();
      return true;
    }
    if (action === 'practice-opt-grade') {
      const p = stateUI.pdf;
      const keyArr = QuestionBank.parseAnswerKey(p.keyText, p.count);
      if (!keyArr.length) {
        toast('Lütfen geçerli bir cevap anahtarı yapıştır (A-E).');
        return true;
      }
      stopOptTimer();
      const div = Number(Store.getState().settings.wrongPenaltyDivisor) || 0;
      let c = 0, w = 0, b = 0;
      const rows = [];
      for (let i = 1; i <= p.count; i++) {
        const picked = p.answers[i] || '';
        const correctKey = keyArr[i - 1] || '';
        let status = 'blank';
        if (!correctKey) {
          rows.push({ picked, correctKey: '', status: 'nokey' });
          continue;
        }
        if (!picked) {
          b += 1;
          status = 'blank';
        } else if (picked === correctKey) {
          c += 1;
          status = 'correct';
        } else {
          w += 1;
          status = 'wrong';
        }
        rows.push({ picked, correctKey, status });
      }
      const tot = c + w + b;
      p.graded = {
        correct: c,
        wrong: w,
        blank: b,
        net: Analyzer.calcNet(c, w, div),
        acc: Analyzer.calcAccuracy(c, tot) || 0,
        keyArr,
        rows
      };
      p.saved = false;
      toast('Optik form okundu: ' + c + 'D ' + w + 'Y ' + b + 'B');
      rerender();
      return true;
    }
    if (action === 'practice-opt-tag') {
      const tag = target.getAttribute('data-tag');
      const arr = stateUI.pdf.errorTags;
      const idx = arr.indexOf(tag);
      if (idx === -1) arr.push(tag);
      else arr.splice(idx, 1);
      target.classList.toggle('active-danger', idx === -1);
      return true;
    }
    if (action === 'practice-opt-save') {
      const p = stateUI.pdf;
      if (!p.graded || p.saved) return true;
      const src = p.publisher === 'Diğer / Kendi Notlarım' && p.customSource.trim()
        ? p.customSource.trim()
        : p.publisher;
      Store.addQuestionLog({
        date: Store.todayISO(),
        subjectId: p.subjectId,
        topicId: p.topicId,
        correct: p.graded.correct,
        wrong: p.graded.wrong,
        blank: p.graded.blank,
        durationMin: Math.max(1, Math.round(p.elapsedSec / 60)),
        source: src,
        errorTags: p.errorTags.slice(),
        note: p.note || 'PDF + Optik Form oturumu'
      });
      p.saved = true;
      toast('Optik sonucu analiz ve soru günlüğüne kaydedildi! 🎉');
      rerender();
      return true;
    }
    // Import & Custom library
    if (action === 'practice-fill-sample') {
      stateUI.importDraft.bulkText =
        '1) Eğitimde "bireyin kendi kararlarını verebilme özerkliğini geliştirmek" hangi rehberlik ilkesine uygundur?\n' +
        'A) Gizlilik\n' +
        'B) Özerklik ve kendi kendini yönetme\n' +
        'C) Toplu ceza\n' +
        'D) Tek tip program\n' +
        'E) Yalnızca seçme-yerleştirme\n' +
        'Cevap: B\n' +
        'Açıklama: Rehberlik bireyin kendi kararlarını vermesini hedefler.\n\n' +
        '2) 1739 sayılı Kanun\'a göre eğitimde burs ve parasız yatılılık hangi temel ilkedir?\n' +
        'A) Fırsat ve imkân eşitliği\n' +
        'B) Laiklik\n' +
        'C) Bilimsellik\n' +
        'D) Süreklilik\n' +
        'E) Yöneltme\n' +
        'Cevap: A\n' +
        'Açıklama: Maddi destekler fırsat ve imkân eşitliği ilkesine girer.';
      rerender();
      return true;
    }
    if (action === 'practice-import-bulk') {
      const d = stateUI.importDraft;
      const items = QuestionBank.parseTextQuestions(d.bulkText, {
        subjectId: d.subjectId,
        topicId: d.topicId,
        source: d.source,
        difficulty: d.difficulty
      });
      if (!items.length) {
        toast('Geçerli formatta soru bulunamadı. "Örnek Şablon" butonuna bak.');
        return true;
      }
      const added = Store.addCustomQuestions(items);
      d.bulkText = '';
      toast(added + ' soru kütüphanene eklendi! 🎉');
      rerender();
      return true;
    }
    if (action === 'practice-del-custom') {
      Store.deleteCustomQuestion(target.getAttribute('data-id'));
      toast('Soru silindi.');
      return true;
    }
    if (action === 'practice-launch-custom') {
      launchQuiz({
        mode: 'custom',
        count: 30,
        feedback: 'instant',
        subjectId: stateUI.importDraft.filterSubject || '',
        source: stateUI.importDraft.filterSource || 'all'
      });
      return true;
    }
    if (action === 'practice-extract-from-open-pdf') {
      if (!stateUI.pdf.fileObj) {
        toast('Önce bir PDF dosyası seç.');
        return true;
      }
      stateUI.importDraft.subjectId = stateUI.pdf.subjectId;
      stateUI.importDraft.topicId = stateUI.pdf.topicId;
      stateUI.importDraft.source = stateUI.pdf.publisher === 'Diğer / Kendi Notlarım' && stateUI.pdf.customSource.trim()
        ? stateUI.pdf.customSource.trim()
        : stateUI.pdf.publisher;
      stateUI.subtab = 'import';
      runPdfExtraction([stateUI.pdf.fileObj]);
      return true;
    }
    if (action === 'practice-extract-toggle') {
      const tid = target.getAttribute('data-tid');
      const it = stateUI.importDraft.extractedItems.find((x) => x.tempId === tid);
      if (it) {
        it.selected = !it.selected;
        rerender();
      }
      return true;
    }
    if (action === 'practice-extract-set-ans') {
      const tid = target.getAttribute('data-tid');
      const ans = Number(target.getAttribute('data-ans'));
      const it = stateUI.importDraft.extractedItems.find((x) => x.tempId === tid);
      if (it && ans >= 0 && ans <= 4) {
        it.answer = ans;
        rerender();
      }
      return true;
    }
    if (action === 'practice-extract-apply-key') {
      const d = stateUI.importDraft;
      const letters = QuestionBank.parseAnswerKey(d.previewKeyText, d.extractedItems.length);
      if (!letters.length) {
        toast('Geçerli cevap anahtarı bulunamadı (A-E).');
        return true;
      }
      const map = { A: 0, B: 1, C: 2, D: 3, E: 4 };
      let updated = 0;
      d.extractedItems.forEach((it, idx) => {
        const ltr = letters[idx];
        if (ltr && map[ltr] !== undefined) {
          it.answer = map[ltr];
          updated += 1;
        }
      });
      toast(updated + ' sorunun cevabı eşleştirildi! 🔑');
      rerender();
      return true;
    }
    if (action === 'practice-extract-clear') {
      stateUI.importDraft.extractedItems = [];
      stateUI.importDraft.extractStats = null;
      stateUI.importDraft.previewKeyText = '';
      rerender();
      return true;
    }
    if (action === 'practice-extract-commit' || action === 'practice-extract-commit-play') {
      const d = stateUI.importDraft;
      const ready = d.extractedItems.filter((q) => q.selected && q.answer >= 0 && q.answer <= 4);
      if (!ready.length) {
        toast('Cevabı belirlenmiş en az 1 soru seçmelisin.');
        return true;
      }
      const toSave = ready.map((q) => ({
        id: Store.uid('pdfq'),
        subjectId: q.subjectId,
        topicId: q.topicId,
        source: q.source,
        examStyle: q.examStyle,
        difficulty: q.difficulty,
        stem: q.stem,
        options: q.options,
        answer: q.answer,
        explanation: q.explanation || ''
      }));
      const added = Store.addCustomQuestions(toSave);
      d.extractedItems = [];
      d.extractStats = null;
      d.previewKeyText = '';
      toast(added + ' soru kendi soru bankana eklendi! 🎉');

      if (action === 'practice-extract-commit-play' && added > 0) {
        stateUI.subtab = 'quiz';
        stateUI.session = {
          status: 'active',
          mode: 'custom',
          feedback: 'instant',
          questions: toSave,
          index: 0,
          answers: {},
          eliminated: {},
          flagged: {},
          errorTags: {},
          elapsedSec: 0,
          logged: false,
          summary: null
        };
        startQuizTimer();
      }
      rerender();
      return true;
    }
    return false;
  }

  function handleChange(el) {
    const action = el.getAttribute('data-action');
    if (action === 'practice-pdf-file') {
      const file = el.files && el.files[0];
      if (!file) return true;
      if (stateUI.pdf.url) {
        try { URL.revokeObjectURL(stateUI.pdf.url); } catch (e) {}
      }
      stateUI.pdf.url = URL.createObjectURL(file);
      stateUI.pdf.fileObj = file;
      stateUI.pdf.fileName = file.name;
      stateUI.pdf.onlyOptical = false;
      stateUI.pdf.scanResult = null;
      stateUI.pdf.manualAdj = { correct: 0, wrong: 0 };
      stateUI.pdf.scanSaved = false;
      toast('PDF yüklendi — istersen "✓ / ✗ İşaretlerini Otomatik Tara"ya bas!');
      rerender();
      return true;
    }
    if (action === 'practice-extract-pdfs') {
      if (el.files && el.files.length) {
        runPdfExtraction(el.files);
      }
      return true;
    }
    if (action === 'practice-import-json') {
      const file = el.files && el.files[0];
      if (!file) return true;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.questions) ? parsed.questions : []);
          const enriched = arr.map((q) => Object.assign({
            subjectId: stateUI.importDraft.subjectId,
            topicId: stateUI.importDraft.topicId,
            source: stateUI.importDraft.source
          }, q));
          const added = Store.addCustomQuestions(enriched);
          toast(added > 0 ? added + ' soru JSON\'dan aktarıldı!' : 'Geçerli soru bulunamadı.');
        } catch (err) {
          toast('JSON dosyası okunamadı.');
        }
      };
      reader.readAsText(file);
      return true;
    }
    if (el.hasAttribute('data-practice-setup')) {
      const k = el.getAttribute('data-practice-setup');
      stateUI.setup[k] = el.value;
      if (k === 'subjectId') stateUI.setup.topicId = '';
      rerender();
      return true;
    }
    if (el.hasAttribute('data-practice-opt')) {
      const k = el.getAttribute('data-practice-opt');
      stateUI.pdf[k] = k === 'count' ? Number(el.value) : el.value;
      if (k === 'subjectId') {
        const s = Store.getSubject(el.value);
        stateUI.pdf.topicId = s && s.topics[0] ? s.topics[0].id : '';
      }
      if (k === 'count') stateUI.pdf.graded = null;
      rerender();
      return true;
    }
    if (el.hasAttribute('data-practice-import')) {
      const k = el.getAttribute('data-practice-import');
      stateUI.importDraft[k] = el.type === 'checkbox' ? el.checked : el.value;
      if (k === 'subjectId') {
        const s = Store.getSubject(el.value);
        stateUI.importDraft.topicId = s && s.topics[0] ? s.topics[0].id : '';
        rerender();
      } else if (k === 'filterSubject' || k === 'filterSource') {
        rerender();
      }
      return true;
    }
    return false;
  }

  function handleInput(el) {
    if (el.hasAttribute('data-practice-opt')) {
      const k = el.getAttribute('data-practice-opt');
      stateUI.pdf[k] = el.value;
      return true;
    }
    const impK = el.getAttribute('data-practice-import');
    if (impK === 'bulkText' || impK === 'previewKeyText') {
      stateUI.importDraft[impK] = el.value;
      return true;
    }
    return false;
  }

  function handleSubmit(formType, form, fd) {
    if (formType === 'practice-add-single') {
      const item = {
        subjectId: String(fd.get('subjectId') || 'egitim'),
        topicId: String(fd.get('topicId') || ''),
        source: String(fd.get('source') || 'Diğer / Kendi Notlarım'),
        difficulty: String(fd.get('difficulty') || 'orta'),
        stem: String(fd.get('stem') || '').trim(),
        options: LETTERS.map((l) => String(fd.get('opt' + l) || '').trim()),
        answer: Number(fd.get('answer')),
        explanation: String(fd.get('explanation') || '').trim()
      };
      const added = Store.addCustomQuestions([item]);
      if (added > 0) {
        form.reset();
        toast('Soru kütüphanene eklendi! ✅');
      } else {
        toast('Lütfen soru metnini ve 5 şıkkı eksiksiz doldur.');
      }
      return true;
    }
    return false;
  }

  window.AGS.Practice = {
    configure,
    render,
    startTopicQuiz,
    handleClick,
    handleChange,
    handleInput,
    handleSubmit
  };
})();

