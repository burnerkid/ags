(function () {
  window.AGS = window.AGS || {};

  const { Curriculum, Store, Analyzer, Planner, Charts, Timer, Practice } = window.AGS;

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Özet', short: 'Özet', icon: '📊', sub: 'MEB-AGS Hazırlık Paneli' },
    { id: 'planner', label: 'Programım', short: 'Program', icon: '📅', sub: 'Analize Göre Otomatik Çalışma Programı' },
    { id: 'practice', label: 'Soru Çöz', short: 'Çöz', icon: '✏️', sub: 'Özgün AGS Testleri, PDF + Optik Form ve Soru Setleri' },
    { id: 'logs', label: 'Soru Takibi', short: 'Sorular', icon: '✅', sub: 'Ders ve Konu Bazlı Soru Günlüğü' },
    { id: 'subjects', label: 'Ders & Konular', short: 'Konular', icon: '📚', sub: 'Müfredat, Durum ve Konu Notları' },
    { id: 'analysis', label: 'Analiz & Koç', short: 'Analiz', icon: '🧠', sub: 'Eksik, Hız ve Hata Tipi Raporu' },
    { id: 'mocks', label: 'Denemeler', short: 'Deneme', icon: '🎯', sub: 'AGS & ÖABT Deneme Sınavı Takibi' },
    { id: 'focus', label: 'Odak & Zaman', short: 'Odak', icon: '⏱️', sub: 'Pomodoro ve Sınav Sayacı' },
    { id: 'settings', label: 'Ayarlar', short: 'Ayar', icon: '⚙️', sub: 'Hedefler, Yedekleme ve iPad Rehberi' }
  ];

  const ui = {
    view: 'dashboard',
    selectedSubjectId: 'egitim',
    selectedPlanDay: (new Date().getDay() + 6) % 7, // 0=Pzt..6=Paz
    logFilters: { subjectId: '', topicId: '', errorTag: '', range: 'all', query: '' },
    topicFilter: 'all',
    activeModal: null,
    editingLogId: null,
    logDraft: null,
    mockDraft: null,
    blockDraft: null,
    drawerTopic: null,
    mobileMoreOpen: false,
    toastTimer: null
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(val, digits) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
    const d = digits != null ? digits : 0;
    return Number(val).toFixed(d).replace('.', ',');
  }

  function fmtDateTR(iso) {
    if (!iso || iso.length < 10) return '—';
    const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    const p = iso.split('-').map(Number);
    return p[2] + ' ' + (months[p[1] - 1] || '') + ' ' + p[0];
  }

  function toast(msg) {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast-msg';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2600);
  }

  function applyTheme() {
    const theme = Store.getState().settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = theme === 'dark' ? '☀️ Açık Mod' : '🌙 Koyu Mod';
    const mIco = document.getElementById('mobileThemeIco');
    if (mIco) mIco.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  function healthBadge(health) {
    if (health === 'critical') return '<span class="pill pill-danger">Kritik Eksik</span>';
    if (health === 'needs_work') return '<span class="pill pill-warning">Gelişim Alanı</span>';
    if (health === 'stale') return '<span class="pill pill-purple">Tekrar Alarmı</span>';
    if (health === 'strong') return '<span class="pill pill-success">Güçlü</span>';
    return '<span class="pill">Başlanmadı</span>';
  }

  function typeBadge(type) {
    const label = Planner.TYPE_LABELS[type] || type;
    const cls = type === 'weakness' ? 'pill-danger'
      : type === 'learning' ? 'pill-accent'
      : type === 'review' ? 'pill-purple'
      : type === 'speed' ? 'pill-warning'
      : type === 'mock' ? 'pill-success'
      : 'pill';
    return '<span class="pill ' + cls + '">' + esc(label) + '</span>';
  }

  function getAnalysis() {
    return Analyzer.analyze(Store.getState());
  }

  function renderChrome(analysis) {
    const state = Store.getState();
    const k = analysis.kpis;
    const urgentCount = analysis.urgentFixes.length;

    // Sidebar nav
    const sbNav = document.getElementById('sidebarNav');
    if (sbNav) {
      sbNav.innerHTML = NAV_ITEMS.map((item) => {
        const badge = item.id === 'analysis' && urgentCount > 0
          ? '<span class="nav-badge">' + urgentCount + '</span>'
          : '';
        return (
          '<button type="button" class="nav-item' + (ui.view === item.id ? ' active' : '') + '"' +
          ' data-action="navigate" data-view="' + item.id + '">' +
          '<span class="nav-ico">' + item.icon + '</span>' +
          '<span>' + esc(item.label) + '</span>' + badge +
          '</button>'
        );
      }).join('');
    }

    // Mobile Bottom Tabbar (5 primary + More)
    const tabbar = document.getElementById('bottomTabbar');
    if (tabbar) {
      const mainTabs = ['dashboard', 'planner', 'practice', 'logs', 'analysis'];
      const isMoreActive = ['subjects', 'mocks', 'focus', 'settings'].includes(ui.view);
      tabbar.innerHTML = mainTabs.map((id) => {
        const item = NAV_ITEMS.find((n) => n.id === id);
        return (
          '<button type="button" class="tab-btn' + (ui.view === id ? ' active' : '') + '"' +
          ' data-action="navigate" data-view="' + id + '">' +
          '<span class="t-ico">' + item.icon + '</span>' +
          '<span>' + esc(item.short) + '</span>' +
          '</button>'
        );
      }).join('') +
        '<button type="button" class="tab-btn' + (isMoreActive ? ' active' : '') + '" data-action="open-more">' +
        '<span class="t-ico">•••</span><span>Diğer</span></button>';
    }

    // Header
    const navMeta = NAV_ITEMS.find((n) => n.id === ui.view) || NAV_ITEMS[0];
    document.getElementById('pageTitle').textContent = navMeta.label;
    document.getElementById('pageSubtitle').textContent = navMeta.sub;

    const countdownText = k.daysToExam !== null ? 'Sınava ' + k.daysToExam + ' gün' : 'Tarih seçilmedi';
    document.getElementById('sidebarCountdown').textContent = countdownText;
    document.getElementById('topCountdownChip').textContent = countdownText;

    const goal = Math.max(10, Number(state.settings.dailyQuestionGoal) || 100);
    const pct = Math.min(100, Math.round((k.todaySolved / goal) * 100));
    document.getElementById('sidebarGoalText').textContent = k.todaySolved + ' / ' + goal;
    document.getElementById('sidebarGoalBar').style.width = pct + '%';

    updateMiniTimers();
  }

  function updateMiniTimers() {
    const snap = Timer.getSnapshot();
    const sPill = document.getElementById('sidebarMiniTimer');
    const tPill = document.getElementById('topMiniTimer');
    if (sPill) {
      sPill.classList.toggle('hidden', !snap.running && snap.elapsedSec === 0);
      const tEl = document.getElementById('miniTimerTime');
      if (tEl) tEl.textContent = snap.formatted;
    }
    if (tPill) {
      tPill.classList.toggle('hidden', !snap.running);
      const tEl = document.getElementById('topMiniTimerTime');
      if (tEl) tEl.textContent = snap.formatted;
    }
    // Live update studio timer digits if on focus view
    const studioDigits = document.getElementById('studioTimerDigits');
    if (studioDigits) {
      studioDigits.textContent = snap.formatted;
      const studioSub = document.getElementById('studioTimerSub');
      if (studioSub) {
        studioSub.textContent = snap.finished ? 'Süre Doldu! Tebrikler 🎉'
          : snap.running ? 'Odak sürüyor...' : (snap.elapsedSec > 0 ? 'Duraklatıldı' : 'Hazır');
      }
      const studioArc = document.getElementById('studioTimerArc');
      if (studioArc) {
        const r = 98;
        const c = 2 * Math.PI * r;
        studioArc.setAttribute('stroke-dashoffset', (c * (1 - snap.progress)).toFixed(1));
      }
      const btn = document.getElementById('studioStartPauseBtn');
      if (btn) btn.textContent = snap.running ? '⏸ Duraklat' : (snap.elapsedSec > 0 && !snap.finished ? '▶ Devam Et' : '▶ Başlat');
    }
  }

  // ========= VIEW 1: DASHBOARD =========
  function renderDashboard(state, analysis) {
    const k = analysis.kpis;
    const goal = Math.max(10, Number(state.settings.dailyQuestionGoal) || 100);
    const greetName = state.settings.userName ? ', ' + esc(state.settings.userName) : '';
    const isEmpty = state.questionLogs.length === 0 && state.mockExams.length === 0;

    // Today's plan blocks
    const jsDay = new Date().getDay();
    const todayPlanIdx = (jsDay + 6) % 7;
    const todayPlanDay = state.weeklyPlan
      ? state.weeklyPlan.days.find((d) => d.dayIndex === todayPlanIdx)
      : null;

    const onboardingHtml = isEmpty ? (
      '<div class="onboarding-banner">' +
      '<div>' +
      '<div style="font-weight:800;font-size:1.02rem;margin-bottom:3px">Hoş geldin! AGS Koçun hazır 🚀</div>' +
      '<div style="font-size:0.86rem;color:var(--text-secondary)">Hemen ilk soru kaydını girerek veya 18 günlük örnek AGS verisiyle tüm analiz ve otomatik program özelliklerini tek dokunuşla gör!</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="load-demo">✨ Demo Verisiyle İncele</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="open-log-modal">+ İlk Sorunu Ekle</button>' +
      '</div></div>'
    ) : '';

    const heroHtml = (
      '<section class="hero-card">' +
      '<div style="flex:1;min-width:240px">' +
      '<div class="hero-kicker">MEB-AGS 2026 Hazırlık Koçu</div>' +
      '<h2 class="hero-title">Başarılar' + greetName + '!</h2>' +
      '<p class="hero-desc">' +
      (analysis.urgentFixes.length
        ? 'Analizine göre en yüksek net kazancı <strong>' + esc(analysis.urgentFixes[0].name) + '</strong> konusunda. Bugünkü programında öncelik bu eksiklere verildi.'
        : 'Düzenli soru girişi yaptıkça koçun eksiklerini, unutma riski olan konuları ve en hızlı net artış fırsatlarını otomatik tespit edecek.') +
      '</p>' +
      '<div class="hero-actions">' +
      '<button type="button" class="btn btn-white btn-sm" data-action="navigate" data-view="practice">✏️ Soru Çöz</button>' +
      '<button type="button" class="btn btn-glass btn-sm" data-action="open-log-modal">+ Hızlı Soru Ekle</button>' +
      '<button type="button" class="btn btn-glass btn-sm" data-action="navigate" data-view="planner">📅 Programımı Gör</button>' +
      '</div></div>' +
      '<div class="hero-rings">' +
      '<div class="hero-ring-wrap">' + Charts.renderRingGauge(k.readinessScore, 100, k.readinessScore + '', 'Hazırlık', '#FDE68A', 102) + '</div>' +
      '<div class="hero-ring-wrap">' + Charts.renderRingGauge(k.todaySolved, goal, k.todaySolved + '', 'Bugün/' + goal, '#6EE7B7', 102) + '</div>' +
      '</div></section>'
    );

    const kpisHtml = (
      '<section class="grid-4">' +
      '<div class="kpi-tile">' +
      '<div class="kpi-label"><span>Tahmini AGS Neti</span><span>🎯</span></div>' +
      '<div class="kpi-value tabular">' + (k.estimatedNet !== null ? fmtNum(k.estimatedNet, 1) : '—') + ' <small style="font-size:0.85rem;color:var(--text-muted)">/ 80</small></div>' +
      '<div class="kpi-foot">Hedef: ' + esc(state.settings.targetNet) + ' net' + (k.latestMockNet !== null ? ' • Son deneme: ' + fmtNum(k.latestMockNet, 1) : '') + '</div>' +
      '</div>' +
      '<div class="kpi-tile">' +
      '<div class="kpi-label"><span>Toplam Çözülen</span><span>📝</span></div>' +
      '<div class="kpi-value tabular">' + k.totalSolved + '</div>' +
      '<div class="kpi-foot">Son 7 gün: ' + k.weekSolved + ' soru • Seri: ' + k.streakDays + ' gün 🔥</div>' +
      '</div>' +
      '<div class="kpi-tile">' +
      '<div class="kpi-label"><span>Genel Doğruluk</span><span>✅</span></div>' +
      '<div class="kpi-value tabular">' + (k.overallAccuracy !== null ? '%' + Math.round(k.overallAccuracy) : '—') + '</div>' +
      '<div class="kpi-foot">' + k.totalCorrect + 'D • ' + k.totalWrong + 'Y • ' + k.totalBlank + 'B</div>' +
      '</div>' +
      '<div class="kpi-tile">' +
      '<div class="kpi-label"><span>Sınav Hızı</span><span>⚡</span></div>' +
      '<div class="kpi-value tabular">' + (k.avgSecPerQuestion !== null ? Math.round(k.avgSecPerQuestion) + ' sn' : '—') + '</div>' +
      '<div class="kpi-foot">İdeal AGS: ~82 sn/soru (110 dk / 80)</div>' +
      '</div></section>'
    );

    // Today Plan Preview
    let todayPlanHtml = '';
    if (todayPlanDay && todayPlanDay.blocks.length) {
      todayPlanHtml = todayPlanDay.blocks.slice(0, 4).map((blk) => {
        const sub = Store.getSubject(blk.subjectId);
        return (
          '<div class="coach-item" style="border-left:4px solid ' + esc(sub ? sub.color : 'var(--accent)') + ';' + (blk.completed ? 'opacity:0.65' : '') + '">' +
          '<div class="coach-item-top">' +
          '<div style="display:flex;gap:10px;align-items:flex-start;flex:1">' +
          '<button type="button" class="pb-check' + (blk.completed ? ' checked' : '') + '" data-action="toggle-block" data-day="' + todayPlanIdx + '" data-block="' + esc(blk.id) + '">' + (blk.completed ? '✓' : '') + '</button>' +
          '<div>' +
          '<div class="pb-meta"><span class="pill-mini">' + esc(blk.slot) + '</span>' + typeBadge(blk.type) + '<span class="pill-mini tabular">' + blk.minutes + ' dk • ' + blk.targetQuestions + ' soru</span></div>' +
          '<div class="coach-item-title">' + esc(blk.title) + '</div>' +
          '</div></div></div>' +
          '<div class="coach-actions">' +
          '<button type="button" class="btn btn-secondary btn-xs" data-action="log-from-block" data-subject="' + esc(blk.subjectId) + '" data-topic="' + esc(blk.topicId) + '" data-min="' + blk.minutes + '">+ Soru Gir</button>' +
          '<button type="button" class="btn btn-ghost btn-xs" data-action="timer-from-block" data-subject="' + esc(blk.subjectId) + '" data-topic="' + esc(blk.topicId) + '" data-min="' + blk.minutes + '" data-title="' + esc(blk.title) + '">⏱️ Başlat</button>' +
          '</div></div>'
        );
      }).join('');
    } else {
      todayPlanHtml = (
        '<div class="empty-inline">' +
        'Henüz haftalık programın oluşturulmadı.<br><br>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="generate-plan-now">✨ Analize Göre Program Oluştur</button>' +
        '</div>'
      );
    }

    // Top 3 Coach Suggestions
    const recs = analysis.urgentFixes.slice(0, 3);
    const coachHtml = recs.length ? recs.map((t) => (
      '<div class="coach-item">' +
      '<div class="coach-item-top">' +
      '<div>' +
      '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px">' +
      '<span class="dot" style="background:' + esc(t.subjectColor) + '"></span>' +
      '<span class="muted" style="font-size:0.76rem;font-weight:600">' + esc(t.subjectName) + '</span>' +
      healthBadge(t.health) +
      '</div>' +
      '<div class="coach-item-title">' + esc(t.name) + '</div>' +
      '</div>' +
      '<strong class="tabular text-danger">' + (t.accuracy !== null ? '%' + Math.round(t.accuracy) : '—') + '</strong>' +
      '</div>' +
      '<div class="coach-item-desc">' + esc(t.prescription.headline) + '</div>' +
      '<div class="coach-actions">' +
      '<button type="button" class="btn btn-secondary btn-xs" data-action="open-topic-drawer" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">📋 Taktik & Analiz</button>' +
      '<button type="button" class="btn btn-ghost btn-xs" data-action="open-log-modal" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">+ Soru Gir</button>' +
      '</div></div>'
    )).join('') : (
      '<div class="empty-inline">Soru ekledikçe kişiselleştirilmiş koç önerilerin burada listelenecek.</div>'
    );

    return (
      onboardingHtml +
      heroHtml +
      kpisHtml +
      '<section class="grid-asymmetric">' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Bugünkü Program</h3><div class="card-sub">' + esc(todayPlanDay ? todayPlanDay.label + ' • ' + fmtDateTR(todayPlanDay.date) : 'Program hazır değil') + '</div></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="planner">Tüm Hafta →</button></div>' +
      '<div class="coach-list">' + todayPlanHtml + '</div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Koç Önerileri</h3><div class="card-sub">Şimdi en çok net getirecek 3 odak</div></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="analysis">Detaylı Analiz →</button></div>' +
      '<div class="coach-list">' + coachHtml + '</div>' +
      '</div></section>' +
      '<section class="grid-asymmetric">' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Son 14 Gün Soru & Doğruluk Trendi</h3><div class="card-sub">Mavi çubuk: çözülen soru • Yeşil çizgi: doğruluk %</div></div></div>' +
      Charts.renderTrendChart(analysis.dailySeries) +
      '</div>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Ders Bazlı Başarı</h3><div class="card-sub">Dikey çizgi %80 ustalık hedefini gösterir</div></div></div>' +
      Charts.renderSubjectBars(analysis.subjectStats) +
      '</div></section>'
    );
  }

  // ========= VIEW 2: PLANNER =========
  function renderPlanner(state, analysis) {
    const plan = state.weeklyPlan;
    const cfg = state.planConfig;
    const modeInfo = Planner.MODE_META[cfg.mode] || Planner.MODE_META.balanced;

    const topControls = (
      '<div class="card">' +
      '<div class="card-header" style="margin-bottom:8px">' +
      '<div><h3 class="card-title">Akıllı Program Oluşturucu</h3>' +
      '<div class="card-sub">Aktif Mod: <strong>' + esc(modeInfo.label) + '</strong> • ' + cfg.dailyMinutes + ' dk/gün • ' + cfg.dailyQuestions + ' soru/gün • ' + (cfg.includeWeeklyMock ? 'Haftalık Deneme Açık' : 'Denemesiz') + '</div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="open-wizard-modal">⚙️ Program Sihirbazı</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="generate-plan-now">✨ Analize Göre Oluştur</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="print-page">🖨️ Yazdır</button>' +
      '</div></div>' +
      '</div>'
    );

    if (!plan || !plan.days.length) {
      return topControls +
        '<div class="card empty-state">' +
        '<div class="e-ico">📅</div>' +
        '<div style="font-weight:800;font-size:1.1rem;color:var(--text)">Haftalık Programın Henüz Oluşturulmadı</div>' +
        '<p style="max-width:480px;margin:0">AGS sınav ağırlıklarına ve çözdüğün sorulardaki eksik/hata analizine göre sana özel günlük bloklar ve "nasıl çalışmalısın" taktikleri üretelim.</p>' +
        '<button type="button" class="btn btn-primary" data-action="open-wizard-modal">✨ İlk Programımı Oluştur</button>' +
        '</div>';
    }

    const totalBlocks = plan.days.reduce((a, d) => a + d.blocks.length, 0);
    const doneBlocks = plan.days.reduce((a, d) => a + d.blocks.filter((b) => b.completed).length, 0);
    const weekPct = totalBlocks > 0 ? Math.round((doneBlocks / totalBlocks) * 100) : 0;

    const coachBanner = (
      '<div class="coach-banner">' +
      '<div class="cb-ico">🧠</div>' +
      '<div style="flex:1">' +
      '<div class="cb-title">Haftalık Koç Stratejisi (' + doneBlocks + '/' + totalBlocks + ' blok tamamlandı • %' + weekPct + ')</div>' +
      '<div class="cb-text">' + esc(plan.coachNote) + '</div>' +
      '<div class="progress-track" style="margin-top:10px;max-width:420px"><div class="progress-fill" style="width:' + weekPct + '%"></div></div>' +
      '</div></div>'
    );

    const todayISO = Store.todayISO();
    const dayStrip = '<div class="day-strip">' + plan.days.map((d) => {
      const done = d.blocks.filter((b) => b.completed).length;
      const tot = d.blocks.length;
      const isSelected = ui.selectedPlanDay === d.dayIndex;
      const isToday = d.date === todayISO;
      const qSum = d.blocks.reduce((a, b) => a + (Number(b.targetQuestions) || 0), 0);
      return (
        '<button type="button" class="day-pill' + (isSelected ? ' active' : '') + (isToday ? ' today' : '') + '"' +
        ' data-action="select-plan-day" data-day="' + d.dayIndex + '">' +
        '<div class="dp-name">' + esc(d.shortLabel) + '</div>' +
        '<div class="dp-date">' + esc(d.date.slice(8, 10) + '.' + d.date.slice(5, 7)) + '</div>' +
        '<div class="dp-stat tabular">' + (d.isRestDay ? 'Dinlenme' : done + '/' + tot + ' • ' + qSum + 's') + '</div>' +
        '</button>'
      );
    }).join('') + '</div>';

    const selDay = plan.days.find((d) => d.dayIndex === ui.selectedPlanDay) || plan.days[0];
    const dayMin = selDay.blocks.reduce((a, b) => a + (Number(b.minutes) || 0), 0);
    const dayQ = selDay.blocks.reduce((a, b) => a + (Number(b.targetQuestions) || 0), 0);

    const blocksHtml = selDay.blocks.length ? selDay.blocks.map((blk) => {
      const sub = Store.getSubject(blk.subjectId);
      const col = sub ? sub.color : 'var(--accent)';
      const moveOptions = plan.days.map((d) =>
        '<option value="' + d.dayIndex + '"' + (d.dayIndex === selDay.dayIndex ? ' selected' : '') + '>' + esc(d.shortLabel) + '</option>'
      ).join('');
      return (
        '<article class="plan-block' + (blk.completed ? ' completed' : '') + '" style="border-left-color:' + esc(col) + '">' +
        '<div class="pb-top">' +
        '<button type="button" class="pb-check' + (blk.completed ? ' checked' : '') + '"' +
        ' data-action="toggle-block" data-day="' + selDay.dayIndex + '" data-block="' + esc(blk.id) + '" aria-label="Tamamlandı">' +
        (blk.completed ? '✓' : '') + '</button>' +
        '<div class="pb-main">' +
        '<div class="pb-meta">' +
        '<span class="pill-mini">' + esc(blk.slot) + '</span>' +
        '<span class="pill-mini" style="background:var(--surface-3);color:var(--text)"><span class="dot" style="background:' + esc(col) + '"></span>' + esc(sub ? sub.shortName : 'Genel') + '</span>' +
        typeBadge(blk.type) +
        '<span class="pill-mini tabular">' + blk.minutes + ' dk' + (blk.targetQuestions ? ' • ' + blk.targetQuestions + ' soru' : '') + '</span>' +
        '</div>' +
        '<div class="pb-title">' + esc(blk.title) + '</div>' +
        '<div class="pb-rationale"><strong>Neden?</strong> ' + esc(blk.rationale) + '</div>' +
        '</div></div>' +
        '<ul class="pb-tactics">' + (blk.tactics || []).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' +
        '<div class="pb-actions">' +
        '<div class="pb-action-group">' +
        '<button type="button" class="btn btn-primary btn-xs" data-action="log-from-block" data-subject="' + esc(blk.subjectId) + '" data-topic="' + esc(blk.topicId) + '" data-min="' + blk.minutes + '">+ Soru Gir</button>' +
        '<button type="button" class="btn btn-secondary btn-xs" data-action="timer-from-block" data-subject="' + esc(blk.subjectId) + '" data-topic="' + esc(blk.topicId) + '" data-min="' + blk.minutes + '" data-title="' + esc(blk.title) + '">⏱️ Başlat</button>' +
        '</div>' +
        '<div class="pb-action-group" style="align-items:center">' +
        '<select class="move-select" style="min-height:30px;font-size:12px;width:auto;padding:2px 6px" data-action="move-block" data-day="' + selDay.dayIndex + '" data-block="' + esc(blk.id) + '" title="Günü değiştir">' + moveOptions + '</select>' +
        '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="delete-block" data-day="' + selDay.dayIndex + '" data-block="' + esc(blk.id) + '">Sil</button>' +
        '</div></div>' +
        '</article>'
      );
    }).join('') : (
      '<div class="card empty-inline">Bu gün dinlenme günü olarak ayarlandı. İstersen aşağıdan manuel blok ekleyebilirsin.</div>'
    );

    return (
      topControls +
      coachBanner +
      dayStrip +
      '<div class="card-header" style="margin:4px 0 0 0">' +
      '<div><h3 class="card-title" style="font-size:1.14rem">' + esc(selDay.label) + ' <span class="muted" style="font-weight:500">(' + fmtDateTR(selDay.date) + ')</span></h3>' +
      '<div class="card-sub tabular">' + selDay.blocks.length + ' blok • ' + dayMin + ' dk • ' + dayQ + ' soru hedefi</div></div>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="open-add-block-modal" data-day="' + selDay.dayIndex + '">+ Manuel Blok Ekle</button>' +
      '</div>' +
      '<div class="plan-blocks">' + blocksHtml + '</div>'
    );
  }

  // ========= VIEW 3: QUESTION LOGS =========
  function renderLogs(state) {
    const f = ui.logFilters;
    const today = Store.todayISO();
    const div = Number(state.settings.wrongPenaltyDivisor) || 0;

    let list = state.questionLogs.slice();
    if (f.subjectId) list = list.filter((l) => l.subjectId === f.subjectId);
    if (f.topicId) list = list.filter((l) => l.topicId === f.topicId);
    if (f.errorTag) list = list.filter((l) => Array.isArray(l.errorTags) && l.errorTags.includes(f.errorTag));
    if (f.range === '7d') {
      const cut = Store.addDaysISO(today, -6);
      list = list.filter((l) => l.date >= cut);
    } else if (f.range === '30d') {
      const cut = Store.addDaysISO(today, -29);
      list = list.filter((l) => l.date >= cut);
    } else if (f.range === 'today') {
      list = list.filter((l) => l.date === today);
    }
    if (f.query.trim()) {
      const q = f.query.toLowerCase();
      list = list.filter((l) => {
        const s = Store.getSubject(l.subjectId);
        const t = Store.getTopic(l.subjectId, l.topicId);
        return (s && s.name.toLowerCase().includes(q)) ||
          (t && t.name.toLowerCase().includes(q)) ||
          (l.source || '').toLowerCase().includes(q) ||
          (l.note || '').toLowerCase().includes(q);
      });
    }

    const sumC = list.reduce((a, l) => a + l.correct, 0);
    const sumW = list.reduce((a, l) => a + l.wrong, 0);
    const sumB = list.reduce((a, l) => a + l.blank, 0);
    const sumTot = sumC + sumW + sumB;
    const sumNet = Analyzer.calcNet(sumC, sumW, div);
    const sumAcc = Analyzer.calcAccuracy(sumC, sumTot);

    const subjectOpts = '<option value="">Tüm Dersler</option>' + state.subjects.map((s) =>
      '<option value="' + esc(s.id) + '"' + (f.subjectId === s.id ? ' selected' : '') + '>' + esc(s.shortName) + '</option>'
    ).join('');

    const selSub = f.subjectId ? Store.getSubject(f.subjectId) : null;
    const topicOpts = '<option value="">Tüm Konular</option>' + (selSub ? selSub.topics.map((t) =>
      '<option value="' + esc(t.id) + '"' + (f.topicId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'
    ).join('') : '');

    const errOpts = '<option value="">Tüm Hata Türleri</option>' + Curriculum.ERROR_TAGS.map((e) =>
      '<option value="' + e.id + '"' + (f.errorTag === e.id ? ' selected' : '') + '>' + esc(e.label) + '</option>'
    ).join('');

    const rowsHtml = list.length ? list.map((l) => {
      const s = Store.getSubject(l.subjectId);
      const t = Store.getTopic(l.subjectId, l.topicId);
      const tot = l.correct + l.wrong + l.blank;
      const net = Analyzer.calcNet(l.correct, l.wrong, div);
      const acc = Analyzer.calcAccuracy(l.correct, tot);
      const tagsHtml = (l.errorTags || []).map((tid) => {
        const em = Curriculum.getErrorTag(tid);
        return em ? '<span class="pill-mini" style="background:' + em.color + '20;color:' + em.color + '">' + esc(em.short) + '</span>' : '';
      }).join('');
      return (
        '<div class="log-row">' +
        '<div class="log-left">' +
        '<div class="log-title">' +
        '<span class="dot" style="background:' + esc(s ? s.color : '#94A3B8') + '"></span>' +
        '<span>' + esc(t ? t.name : 'Genel Soru Çözümü') + '</span>' +
        '<span class="pill-mini">' + esc(s ? s.shortName : '') + '</span>' +
        '</div>' +
        '<div class="log-sub">' +
        '<span>📅 ' + fmtDateTR(l.date) + '</span>' +
        (l.durationMin ? '<span>⏱️ ' + l.durationMin + ' dk</span>' : '') +
        (l.source ? '<span>📖 ' + esc(l.source) + '</span>' : '') +
        tagsHtml +
        '</div>' +
        (l.note ? '<div style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px">💬 ' + esc(l.note) + '</div>' : '') +
        '</div>' +
        '<div class="log-stats">' +
        '<div class="log-stat-col"><div class="log-stat-val tabular">' + tot + '</div><div class="log-stat-lbl">SORU</div></div>' +
        '<div class="log-stat-col"><div class="log-stat-val tabular" style="color:var(--success)">' + l.correct + '</div><div class="log-stat-lbl">D</div></div>' +
        '<div class="log-stat-col"><div class="log-stat-val tabular" style="color:var(--danger)">' + l.wrong + '</div><div class="log-stat-lbl">Y</div></div>' +
        '<div class="log-stat-col"><div class="log-stat-val tabular">' + fmtNum(net, 2) + '</div><div class="log-stat-lbl">NET</div></div>' +
        '<div class="log-stat-col"><div class="log-stat-val tabular">' + (acc !== null ? '%' + Math.round(acc) : '—') + '</div><div class="log-stat-lbl">BAŞARI</div></div>' +
        '<div style="display:flex;gap:4px">' +
        '<button type="button" class="btn btn-ghost btn-xs" data-action="edit-log" data-id="' + esc(l.id) + '">Düzenle</button>' +
        '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="delete-log" data-id="' + esc(l.id) + '">Sil</button>' +
        '</div></div></div>'
      );
    }).join('') : (
      '<div class="card empty-state">' +
      '<div class="e-ico">📝</div>' +
      '<div style="font-weight:700;color:var(--text)">Bu filtreye uygun soru kaydı bulunamadı</div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="open-log-modal">+ Yeni Soru Kaydı Ekle</button>' +
      '</div>'
    );

    return (
      '<div class="card">' +
      '<div class="card-header">' +
      '<div><h3 class="card-title">Soru Günlüğü</h3><div class="card-sub">Tüm ders ve konularda çözdüğün soruları filtrele, düzenle veya CSV indir</div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="export-csv">⬇️ CSV İndir</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="open-log-modal">+ Soru Ekle</button>' +
      '</div></div>' +
      '<div class="filter-bar">' +
      '<select data-filter="subjectId">' + subjectOpts + '</select>' +
      '<select data-filter="topicId"' + (!selSub ? ' disabled' : '') + '>' + topicOpts + '</select>' +
      '<select data-filter="errorTag">' + errOpts + '</select>' +
      '<select data-filter="range">' +
      '<option value="all"' + (f.range === 'all' ? ' selected' : '') + '>Tüm Zamanlar</option>' +
      '<option value="today"' + (f.range === 'today' ? ' selected' : '') + '>Bugün</option>' +
      '<option value="7d"' + (f.range === '7d' ? ' selected' : '') + '>Son 7 Gün</option>' +
      '<option value="30d"' + (f.range === '30d' ? ' selected' : '') + '>Son 30 Gün</option>' +
      '</select>' +
      '<input type="search" placeholder="Konu, kaynak veya not ara..." value="' + esc(f.query) + '" data-filter="query">' +
      '</div></div>' +
      '<div class="grid-4">' +
      '<div class="kpi-tile"><div class="kpi-label">Kayıt / Soru</div><div class="kpi-value tabular">' + sumTot + '</div><div class="kpi-foot">' + list.length + ' kayıt</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Toplam Net</div><div class="kpi-value tabular text-accent">' + fmtNum(sumNet, 2) + '</div><div class="kpi-foot">' + sumC + 'D / ' + sumW + 'Y / ' + sumB + 'B</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Ortalama Başarı</div><div class="kpi-value tabular">' + (sumAcc !== null ? '%' + Math.round(sumAcc) : '—') + '</div><div class="kpi-foot">Filtre sonucu</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Toplam Süre</div><div class="kpi-value tabular">' + list.reduce((a, l) => a + (l.durationMin || 0), 0) + ' dk</div><div class="kpi-foot">Soru çözüm süresi</div></div>' +
      '</div>' +
      '<div class="log-list">' + rowsHtml + '</div>'
    );
  }

  // ========= VIEW 4: SUBJECTS & TOPICS =========
  function renderSubjects(state, analysis) {
    if (!state.subjects.some((s) => s.id === ui.selectedSubjectId)) {
      ui.selectedSubjectId = state.subjects[0] ? state.subjects[0].id : '';
    }
    const selSub = Store.getSubject(ui.selectedSubjectId);

    const subjectTiles = state.subjects.map((s) => {
      const st = analysis.subjectStats.find((x) => x.id === s.id);
      const isAct = s.id === ui.selectedSubjectId;
      return (
        '<button type="button" class="subject-tile' + (isAct ? ' active' : '') + '"' +
        ' data-action="select-subject" data-subject-id="' + esc(s.id) + '">' +
        '<div class="st-top">' +
        '<span class="st-name"><span class="dot" style="background:' + esc(s.color) + '"></span>' + esc(s.shortName) + '</span>' +
        '<span class="pill-mini">' + esc(s.examQuestions) + ' soru</span>' +
        '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + Math.round(st ? st.coveragePct : 0) + '%;background:' + esc(s.color) + '"></div></div>' +
        '<div class="st-sub tabular"><span>' + s.topics.length + ' konu • ' + (st ? st.solved : 0) + ' ç.</span><strong>' + (st && st.accuracy !== null ? '%' + Math.round(st.accuracy) : '—') + '</strong></div>' +
        '</button>'
      );
    }).join('');

    let topicArea = '<div class="card empty-inline">Ders seçiniz.</div>';
    if (selSub) {
      let tStats = analysis.topicStats.filter((t) => t.subjectId === selSub.id);
      if (ui.topicFilter !== 'all') {
        tStats = tStats.filter((t) => t.health === ui.topicFilter || t.status === ui.topicFilter);
      }
      const topicCards = tStats.length ? tStats.map((t) => {
        const statusOpts = Curriculum.TOPIC_STATUSES.map((st) =>
          '<option value="' + st.id + '"' + (t.status === st.id ? ' selected' : '') + '>' + esc(st.label) + '</option>'
        ).join('');
        const stars = [1, 2, 3, 4, 5].map((n) =>
          '<button type="button" class="star-btn' + (n <= t.confidence ? ' filled' : '') + '"' +
          ' data-action="set-topic-confidence" data-subject="' + esc(selSub.id) + '" data-topic="' + esc(t.id) + '" data-val="' + n + '">★</button>'
        ).join('');
        return (
          '<div class="topic-card">' +
          '<div class="topic-head">' +
          '<div style="flex:1;min-width:200px">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px">' +
          healthBadge(t.health) +
          '<span class="pill-mini tabular">' + t.solved + ' / ' + t.targetQuestions + ' soru</span>' +
          (t.accuracy !== null ? '<span class="pill-mini tabular">%' + Math.round(t.accuracy) + ' doğru</span>' : '') +
          '</div>' +
          '<div class="topic-title">' + esc(t.name) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:6px">' +
          '<button type="button" class="btn btn-primary btn-xs" data-action="open-log-modal" data-subject="' + esc(selSub.id) + '" data-topic="' + esc(t.id) + '">+ Soru Ekle</button>' +
          '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="delete-topic" data-subject="' + esc(selSub.id) + '" data-topic="' + esc(t.id) + '">Sil</button>' +
          '</div></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + Math.round(t.progressPct) + '%;background:' + esc(selSub.color) + '"></div></div>' +
          '<div class="topic-controls">' +
          '<select data-action="set-topic-status" data-subject="' + esc(selSub.id) + '" data-topic="' + esc(t.id) + '">' + statusOpts + '</select>' +
          '<div style="display:flex;align-items:center;gap:4px"><span class="muted" style="font-size:0.78rem;font-weight:600">Özgüven:</span><span class="star-group">' + stars + '</span></div>' +
          '<div style="display:flex;align-items:center;gap:6px;margin-left:auto"><span class="muted" style="font-size:0.78rem">Hedef:</span>' +
          '<input type="number" min="10" max="1000" step="10" value="' + t.targetQuestions + '" style="width:82px;min-height:36px;padding:4px 8px;font-size:14px" data-action="set-topic-target" data-subject="' + esc(selSub.id) + '" data-topic="' + esc(t.id) + '"></div>' +
          '</div>' +
          (t.studyTip ? '<div class="topic-tip-box">💡 <strong>Koç İpucu:</strong> ' + esc(t.studyTip) + '</div>' : '') +
          '<div class="form-field">' +
          '<label class="form-label">Konu Notları / Yanlış Defteri</label>' +
          '<textarea rows="2" placeholder="Bu konuda karıştırdığın maddeleri, formülleri veya püf noktalarını yaz (otomatik kaydedilir)..."' +
          ' data-action="set-topic-note" data-subject="' + esc(selSub.id) + '" data-topic="' + esc(t.id) + '">' + esc(t.notes) + '</textarea>' +
          '</div></div>'
        );
      }).join('') : '<div class="card empty-inline">Bu filtrede konu bulunmuyor.</div>';

      topicArea = (
        '<div style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="card">' +
        '<div class="card-header">' +
        '<div><h3 class="card-title" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:' + esc(selSub.color) + ';width:12px;height:12px"></span>' + esc(selSub.name) + '</h3>' +
        '<div class="card-sub">Sınav ağırlığı: ' + esc(selSub.examQuestions) + ' soru • ' + selSub.topics.length + ' konu</div></div>' +
        (!selSub.isOabt && !['egitim','sozel','sayisal','mevzuat','tarih','cografya'].includes(selSub.id)
          ? '<button type="button" class="btn btn-danger btn-xs" data-action="delete-subject" data-subject-id="' + esc(selSub.id) + '">Dersi Sil</button>' : '') +
        '</div>' +
        '<form class="inline-add-row" data-form="add-topic" data-subject="' + esc(selSub.id) + '">' +
        '<input type="text" name="topicName" placeholder="Bu derse yeni konu ekle (ör. 657 DMK, Öğretim Tasarımı)..." required>' +
        '<button type="submit" class="btn btn-primary btn-sm">+ Konu Ekle</button>' +
        '</form>' +
        '<div class="chip-group" style="margin-top:12px">' +
        [['all','Tümü'],['critical','Kritik'],['needs_work','Gelişim'],['stale','Tekrar Alarmı'],['strong','Güçlü'],['unstarted','Başlanmadı']].map(([id, lbl]) =>
          '<button type="button" class="chip-btn' + (ui.topicFilter === id ? ' active' : '') + '" data-action="set-topic-filter" data-val="' + id + '">' + lbl + '</button>'
        ).join('') +
        '</div></div>' +
        topicCards +
        '</div>'
      );
    }

    return (
      '<div class="grid-curriculum">' +
      '<div class="card subject-nav-card">' +
      '<div class="card-header" style="margin-bottom:4px"><h3 class="card-title">Dersler</h3>' +
      '<button type="button" class="btn btn-secondary btn-xs" data-action="open-subject-modal">+ Ekle / ÖABT</button></div>' +
      subjectTiles +
      '</div>' +
      topicArea +
      '</div>'
    );
  }

  // ========= VIEW 5: ANALYSIS & COACH =========
  function renderAnalysis(state, analysis) {
    const k = analysis.kpis;
    const errSegments = analysis.errorProfile.filter((e) => e.count > 0).map((e) => ({
      label: e.label,
      value: e.count,
      color: e.color
    }));
    const topErr = analysis.errorProfile.find((e) => e.count > 0);

    const subjRows = analysis.subjectStats.map((s) => (
      '<tr>' +
      '<td><span style="display:flex;align-items:center;gap:7px;font-weight:700"><span class="dot" style="background:' + esc(s.color) + '"></span>' + esc(s.shortName) + '</span></td>' +
      '<td class="tabular">' + s.examQuestions + '</td>' +
      '<td class="tabular">' + s.solved + '</td>' +
      '<td class="tabular"><strong>' + (s.accuracy !== null ? '%' + Math.round(s.accuracy) : '—') + '</strong></td>' +
      '<td class="tabular">' + (s.avgSecPerQ !== null ? Math.round(s.avgSecPerQ) + ' sn' : '—') + '</td>' +
      '<td><span class="pill-mini">' + esc(s.paceStatus) + '</span></td>' +
      '<td class="tabular"><strong>' + (s.estimatedExamNet !== null ? fmtNum(s.estimatedExamNet, 1) : '—') + '</strong></td>' +
      '</tr>'
    )).join('');

    const heatmapGroups = state.subjects.map((s) => {
      const topics = analysis.topicStats.filter((t) => t.subjectId === s.id);
      return (
        '<div class="mastery-group">' +
        '<div class="mastery-group-head"><span class="dot" style="background:' + esc(s.color) + '"></span>' + esc(s.shortName) + '</div>' +
        '<div class="mastery-tiles">' +
        topics.map((t) => (
          '<button type="button" class="m-tile h-' + t.health + '" data-action="open-topic-drawer" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">' +
          '<div class="m-tile-name">' + esc(t.name) + '</div>' +
          '<div class="m-tile-stat tabular">' +
          (t.solved > 0 ? '%' + Math.round(t.accuracy) + ' • ' + t.solved + ' soru' : 'Henüz başlanmadı') +
          (t.daysSince !== null && t.daysSince >= 10 ? ' • ' + t.daysSince + 'g' : '') +
          '</div></button>'
        )).join('') +
        '</div></div>'
      );
    }).join('');

    function renderCoachBox(title, subtitle, items, emptyText) {
      return (
        '<div class="card">' +
        '<div class="card-header"><div><h3 class="card-title">' + title + '</h3><div class="card-sub">' + subtitle + '</div></div></div>' +
        '<div class="coach-list">' +
        (items.length ? items.map((t) => (
          '<div class="coach-item">' +
          '<div class="coach-item-top"><div>' +
          '<div class="muted" style="font-size:0.75rem;font-weight:700">' + esc(t.subjectName) + ' • Öncelik: ' + t.urgency + '/100</div>' +
          '<div class="coach-item-title">' + esc(t.name) + '</div></div>' +
          healthBadge(t.health) + '</div>' +
          '<div class="coach-item-desc">' + esc(t.prescription.headline) + '</div>' +
          '<div class="coach-actions">' +
          '<button type="button" class="btn btn-secondary btn-xs" data-action="open-topic-drawer" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">Detay & Reçete</button>' +
          '<button type="button" class="btn btn-ghost btn-xs" data-action="open-log-modal" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">+ Soru Gir</button>' +
          '</div></div>'
        )).join('') : '<div class="empty-inline">' + emptyText + '</div>') +
        '</div></div>'
      );
    }

    return (
      '<section class="grid-3">' +
      '<div class="card" style="display:flex;align-items:center;gap:16px">' +
      Charts.renderRingGauge(k.readinessScore, 100, k.readinessScore + '', 'Puan', 'var(--accent)', 106) +
      '<div><div style="font-weight:800;font-size:1.05rem">Hazırlık Endeksi</div>' +
      '<div class="muted" style="font-size:0.82rem;margin-top:3px">Doğruluk (%42), müfredat kapsama (%23), deneme neti (%20) ve düzenlilik (%15) bileşimidir.</div></div></div>' +
      '<div class="card">' +
      '<div class="kpi-label">Tahmini AGS Sınav Neti</div>' +
      '<div class="kpi-value tabular" style="font-size:2rem;margin:4px 0">' + (k.estimatedNet !== null ? fmtNum(k.estimatedNet, 1) : '—') + ' <small style="font-size:1rem;color:var(--text-muted)">/ 80</small></div>' +
      '<div class="muted" style="font-size:0.82rem">Hedefine ' + (k.estimatedNet !== null ? fmtNum(Math.max(0, state.settings.targetNet - k.estimatedNet), 1) : '—') + ' net kaldı.</div></div>' +
      '<div class="card">' +
      '<div class="kpi-label">Toplam Çalışma & Süreklilik</div>' +
      '<div class="kpi-value tabular" style="font-size:2rem;margin:4px 0">' + k.streakDays + ' gün 🔥</div>' +
      '<div class="muted" style="font-size:0.82rem">Kayıtlı çalışma: ' + fmtNum(k.totalStudyMinutes / 60, 1) + ' saat • ' + k.totalSolved + ' soru</div></div>' +
      '</section>' +
      '<section class="grid-asymmetric">' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Ders Bazlı Performans & Hız</h3><div class="card-sub">Projeksiyon netleri AGS ağırlıkları üzerinden hesaplanır</div></div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Ders</th><th>Soru</th><th>Çözülen</th><th>Başarı</th><th>Hız</th><th>Tempo</th><th>Tah. Net</th></tr></thead><tbody>' + subjRows + '</tbody></table></div></div>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Hata Türü Profili</h3><div class="card-sub">En çok nerede net kaybediyorsun?</div></div></div>' +
      Charts.renderDonutChart(errSegments, analysis.totalErrorTagHits + '', 'Hata Etiketi') +
      (topErr ? '<div class="topic-tip-box" style="margin-top:12px">🎯 <strong>#1 Düzeltme: ' + esc(topErr.label) + '</strong> — ' + esc(topErr.advice) + '</div>' : '') +
      '</div></section>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Konu Sağlık Haritası (Mastery Heatmap)</h3><div class="card-sub">Herhangi bir konuya dokunarak eksik analizini ve çalışma reçetesini gör</div></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<span class="pill pill-danger">Kritik</span><span class="pill pill-warning">Gelişim</span><span class="pill pill-purple">Tekrar</span><span class="pill pill-success">Güçlü</span><span class="pill">Başlanmadı</span>' +
      '</div></div>' +
      heatmapGroups +
      '</div>' +
      '<section class="grid-2">' +
      renderCoachBox('🔥 En Acil Müdahaleler', 'Yüksek sınav ağırlıklı ve düşük başarı oranlı konular', analysis.urgentFixes, 'Harika! Şu an kritik seviyede konu görünmüyor.') +
      renderCoachBox('⚡ Hızlı Net Fırsatları', '%60-%80 arası — az emekle en yüksek net artışı', analysis.quickWins, 'Bu bantta konu oluşması için biraz daha soru verisi gerekli.') +
      renderCoachBox('🧠 Unutma Riski / Tekrar Alarmı', '10+ gündür dokunulmayan konular', analysis.forgettingAlerts, 'Tekrar alarmı veren konu yok, güncelsin!') +
      renderCoachBox('🚀 Henüz Başlanmamış Önemli Konular', 'Müfredat ağırlığına göre sıradaki başlıklar', analysis.unstartedHighImpact, 'Tüm konulara en az bir kez başlamışsın, süper!') +
      '</section>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">Son 12 Haftalık Çalışma Yoğunluğu</h3><div class="card-sub">Apple Fitness tarzı süreklilik takvimi (günlük hedefine göre)</div></div></div>' +
      Charts.renderActivityHeatmap(analysis.activityGrid) +
      '</div>'
    );
  }

  // ========= VIEW 6: MOCK EXAMS =========
  function renderMocks(state, analysis) {
    const mocks = analysis.mockSummary.slice().reverse();
    const agsMocks = analysis.mockSummary.filter((m) => m.type === 'AGS');
    const bestNet = agsMocks.length ? Math.max(...agsMocks.map((m) => m.net)) : null;
    const avgNet = agsMocks.length ? agsMocks.reduce((a, m) => a + m.net, 0) / agsMocks.length : null;
    const latestNet = agsMocks.length ? agsMocks[agsMocks.length - 1].net : null;
    const div = Number(state.settings.wrongPenaltyDivisor) || 0;

    const cardsHtml = mocks.length ? mocks.map((m) => {
      const cells = m.breakdown.filter((b) => b.correct + b.wrong + b.blank > 0).map((b) => {
        const s = Store.getSubject(b.subjectId);
        const bNet = Analyzer.calcNet(b.correct, b.wrong, div);
        return (
          '<div class="mb-cell">' +
          '<div class="mb-name"><span class="dot" style="background:' + esc(s ? s.color : '#94A3B8') + '"></span>' + esc(s ? s.shortName : b.subjectId) + '</div>' +
          '<div class="tabular"><strong>' + fmtNum(bNet, 2) + ' net</strong> <span class="muted">(' + b.correct + 'D ' + b.wrong + 'Y)</span></div>' +
          '</div>'
        );
      }).join('');
      return (
        '<div class="card">' +
        '<div class="card-header">' +
        '<div><div style="display:flex;gap:6px;align-items:center;margin-bottom:3px">' +
        '<span class="pill pill-accent">' + esc(m.type) + '</span>' +
        '<span class="muted" style="font-size:0.8rem">📅 ' + fmtDateTR(m.date) + ' • ⏱️ ' + m.durationMin + ' dk</span></div>' +
        '<h3 class="card-title">' + esc(m.title) + '</h3></div>' +
        '<div style="display:flex;align-items:center;gap:14px">' +
        '<div style="text-align:right"><div class="tabular" style="font-size:1.5rem;font-weight:800;color:var(--accent)">' + fmtNum(m.net, 2) + ' <small style="font-size:0.85rem;color:var(--text-muted)">net</small></div>' +
        '<div class="muted tabular" style="font-size:0.78rem">' + m.correct + 'D • ' + m.wrong + 'Y • ' + m.blank + 'B</div></div>' +
        '<button type="button" class="btn btn-ghost btn-xs text-danger" data-action="delete-mock" data-id="' + esc(m.id) + '">Sil</button>' +
        '</div></div>' +
        '<div class="mock-breakdown-grid">' + cells + '</div>' +
        (m.note ? '<div class="topic-tip-box" style="margin-top:10px">💬 ' + esc(m.note) + '</div>' : '') +
        '</div>'
      );
    }).join('') : (
      '<div class="card empty-state">' +
      '<div class="e-ico">🎯</div>' +
      '<div style="font-weight:700;color:var(--text)">Henüz deneme kaydı yok</div>' +
      '<p style="margin:0;max-width:440px">AGS (80 soru) veya ÖABT (50 soru) deneme sonuçlarını ders bazında kaydet, net gelişim grafiğini canlı izle.</p>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="open-mock-modal">+ İlk Denemeyi Kaydet</button>' +
      '</div>'
    );

    return (
      '<div class="grid-4">' +
      '<div class="kpi-tile"><div class="kpi-label">Son AGS Neti</div><div class="kpi-value tabular text-accent">' + (latestNet !== null ? fmtNum(latestNet, 2) : '—') + '</div><div class="kpi-foot">Hedef: ' + esc(state.settings.targetNet) + ' net</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">En Yüksek Net</div><div class="kpi-value tabular text-success">' + (bestNet !== null ? fmtNum(bestNet, 2) : '—') + '</div><div class="kpi-foot">Kişisel rekor</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Ortalama Net</div><div class="kpi-value tabular">' + (avgNet !== null ? fmtNum(avgNet, 2) : '—') + '</div><div class="kpi-foot">' + agsMocks.length + ' AGS denemesi</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Hedefe Kalan</div><div class="kpi-value tabular">' + (latestNet !== null ? fmtNum(Math.max(0, state.settings.targetNet - latestNet), 1) : '—') + '</div><div class="kpi-foot">Net farkı</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="card-header"><div><h3 class="card-title">AGS Net Gelişim Grafiği</h3><div class="card-sub">Yeşil kesik çizgi hedef netini gösterir</div></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="open-mock-modal">+ Yeni Deneme Kaydet</button></div>' +
      Charts.renderMockTrendChart(analysis.mockSummary, state.settings.targetNet) +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:14px">' + cardsHtml + '</div>'
    );
  }

  // ========= VIEW 7: FOCUS TIMER =========
  function renderFocus(state) {
    const snap = Timer.getSnapshot();
    const r = 98;
    const c = 2 * Math.PI * r;
    const subOpts = state.subjects.map((s) =>
      '<option value="' + esc(s.id) + '"' + (snap.subjectId === s.id ? ' selected' : '') + '>' + esc(s.shortName) + '</option>'
    ).join('');
    const selSub = Store.getSubject(snap.subjectId);
    const topicOpts = '<option value="">(Konu seçilmedi)</option>' + (selSub ? selSub.topics.map((t) =>
      '<option value="' + esc(t.id) + '"' + (snap.topicId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'
    ).join('') : '');

    const presetBtns = Object.values(Timer.PRESETS).map((p) =>
      '<button type="button" class="chip-btn' + (snap.presetId === p.id ? ' active' : '') + '"' +
      ' data-action="timer-preset" data-preset="' + p.id + '">' + esc(p.label) + '</button>'
    ).join('');

    const recentSessions = state.studySessions.slice(0, 8).map((se) => {
      const s = Store.getSubject(se.subjectId);
      const t = Store.getTopic(se.subjectId, se.topicId);
      return (
        '<div class="log-row">' +
        '<div><strong>' + esc(s ? s.shortName : 'Genel') + '</strong>' + (t ? ' • ' + esc(t.name) : '') +
        '<div class="muted" style="font-size:0.78rem">' + fmtDateTR(se.date) + ' • ' + esc(se.mode) + '</div></div>' +
        '<span class="pill pill-accent tabular">' + se.minutes + ' dk</span></div>'
      );
    }).join('');

    return (
      '<div class="card timer-studio">' +
      '<div class="chip-group" style="justify-content:center">' + presetBtns + '</div>' +
      '<div style="position:relative;width:236px;height:236px;display:flex;align-items:center;justify-content:center">' +
      '<svg viewBox="0 0 236 236" width="236" height="236">' +
      '<circle cx="118" cy="118" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="14"/>' +
      '<circle id="studioTimerArc" cx="118" cy="118" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="14"' +
      ' stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - snap.progress)).toFixed(1) + '"' +
      ' transform="rotate(-90 118 118)"/>' +
      '</svg>' +
      '<div class="ring-gauge-center">' +
      '<div id="studioTimerDigits" class="timer-display tabular">' + snap.formatted + '</div>' +
      '<div id="studioTimerSub" class="muted" style="font-size:0.84rem;font-weight:600">' +
      (snap.finished ? 'Süre Doldu! Tebrikler 🎉' : snap.running ? 'Odak sürüyor...' : (snap.elapsedSec > 0 ? 'Duraklatıldı' : 'Hazır')) +
      '</div></div></div>' +
      '<div class="form-grid" style="width:100%;max-width:520px;text-align:left">' +
      '<div class="form-field"><label class="form-label">Ders</label><select data-action="timer-target-subject">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Konu</label><select data-action="timer-target-topic">' + topicOpts + '</select></div>' +
      '</div>' +
      '<div class="timer-controls">' +
      '<button type="button" id="studioStartPauseBtn" class="btn btn-primary" style="min-width:150px" data-action="timer-toggle">' +
      (snap.running ? '⏸ Duraklat' : (snap.elapsedSec > 0 && !snap.finished ? '▶ Devam Et' : '▶ Başlat')) + '</button>' +
      '<button type="button" class="btn btn-secondary" data-action="timer-reset">↺ Sıfırla</button>' +
      '<button type="button" class="btn btn-success" data-action="timer-save-log">✓ Süreyi Kaydet & Soru Ekle</button>' +
      '</div></div>' +
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Son Odak Oturumları</h3></div>' +
      '<div class="log-list">' + (recentSessions || '<div class="empty-inline">Henüz kaydedilmiş odak oturumu yok.</div>') + '</div>' +
      '</div>'
    );
  }

  // ========= VIEW 8: SETTINGS =========
  function renderSettings(state) {
    const s = state.settings;
    return (
      '<section class="grid-2">' +
      '<div class="card settings-section">' +
      '<h3 class="card-title">Kişisel Sınav Hedefleri</h3>' +
      '<form class="form-grid" data-form="save-settings">' +
      '<div class="form-field"><label class="form-label">Adın (isteğe bağlı)</label><input type="text" name="userName" value="' + esc(s.userName) + '" placeholder="Ör. Ayşe"></div>' +
      '<div class="form-field"><label class="form-label">Sınav Tarihi</label><input type="date" name="examDate" value="' + esc(s.examDate) + '"></div>' +
      '<div class="form-field"><label class="form-label">Hedef AGS Neti (80 üzerinden)</label><input type="number" name="targetNet" min="10" max="80" step="0.5" value="' + esc(s.targetNet) + '"></div>' +
      '<div class="form-field"><label class="form-label">Günlük Soru Hedefi</label><input type="number" name="dailyQuestionGoal" min="10" max="400" step="5" value="' + esc(s.dailyQuestionGoal) + '"></div>' +
      '<div class="form-field"><label class="form-label">Günlük Çalışma Süresi (dk)</label><input type="number" name="dailyMinutesGoal" min="30" max="600" step="15" value="' + esc(s.dailyMinutesGoal) + '"></div>' +
      '<div class="form-field"><label class="form-label">Yanlış Götürme Kuralı</label>' +
      '<select name="wrongPenaltyDivisor">' +
      '<option value="4"' + (Number(s.wrongPenaltyDivisor) === 4 ? ' selected' : '') + '>ÖSYM Standart (4Y = 1D)</option>' +
      '<option value="0"' + (Number(s.wrongPenaltyDivisor) === 0 ? ' selected' : '') + '>Yanlış götürmez</option>' +
      '</select></div>' +
      '<div class="form-field full"><button type="submit" class="btn btn-primary">Ayarları Kaydet</button></div>' +
      '</form></div>' +
      '<div class="card settings-section">' +
      '<h3 class="card-title">Yedekleme & Veri Yönetimi</h3>' +
      '<p class="muted" style="margin:0;font-size:0.86rem">Tüm verilerin cihazında (iPad/tarayıcı localStorage) güvenle saklanır. Düzenli aralıklarla JSON yedeği indirerek iCloud Drive\'ına kaydedebilirsin.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px">' +
      '<button type="button" class="btn btn-secondary" data-action="export-json">💾 JSON Yedek İndir</button>' +
      '<label class="btn btn-secondary" style="cursor:pointer">📂 Yedekten Geri Yükle<input type="file" accept="application/json,.json" data-action="import-json" style="display:none"></label>' +
      '<button type="button" class="btn btn-secondary" data-action="export-csv">📊 CSV Soru Dökümü</button>' +
      '</div>' +
      '<hr style="border:0;border-top:1px solid var(--border);margin:6px 0">' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="load-demo">✨ Demo Verisi Yükle</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="open-subject-modal">🎓 ÖABT Alanını Yönet</button>' +
      '<button type="button" class="btn btn-danger btn-sm" data-action="reset-all">🗑️ Tüm Verileri Sıfırla</button>' +
      '</div></div></section>' +
      '<div class="card settings-section">' +
      '<h3 class="card-title">📱 iPad Ana Ekrana Uygulama Gibi Ekleme Rehberi</h3>' +
      '<ol class="ipad-guide-steps">' +
      '<li>Bu uygulamayı <strong>Safari</strong> üzerinden aç (GitHub Pages veya HTTPS bağlantısıyla).</li>' +
      '<li>Sağ üstteki <strong>Paylaş</strong> simgesine (yukarı oklu kare) dokun.</li>' +
      '<li>Açılan listeden <strong>"Ana Ekrana Ekle"</strong> seçeneğini seç ve sağ üstte <strong>Ekle</strong>\'ye bas.</li>' +
      '<li>Artık iPad\'inde adres çubuğu olmayan, tam ekran ve <strong>çevrimdışı çalışan</strong> AGS Akademi uygulamana sahip oldun!</li>' +
      '</ol></div>'
    );
  }

  // ========= MODALS =========
  function openLogModal(opts) {
    const state = Store.getState();
    const editing = opts && opts.logId ? state.questionLogs.find((l) => l.id === opts.logId) : null;
    ui.editingLogId = editing ? editing.id : null;
    const defaultSub = (editing && editing.subjectId) || (opts && opts.subjectId) || ui.selectedSubjectId || state.subjects[0].id;
    const subObj = Store.getSubject(defaultSub) || state.subjects[0];
    const defaultTopic = (editing && editing.topicId) || (opts && opts.topicId) || (subObj.topics[0] ? subObj.topics[0].id : '');

    ui.logDraft = {
      date: editing ? editing.date : Store.todayISO(),
      subjectId: subObj.id,
      topicId: defaultTopic,
      newTopicName: '',
      correct: editing ? editing.correct : 15,
      wrong: editing ? editing.wrong : 3,
      blank: editing ? editing.blank : 2,
      durationMin: editing ? editing.durationMin : (opts && opts.durationMin ? Number(opts.durationMin) : 25),
      source: editing ? editing.source : '',
      errorTags: editing ? (editing.errorTags || []).slice() : [],
      note: editing ? editing.note : ''
    };
    ui.activeModal = 'log';
    renderModal();
  }

  function renderLogModal() {
    const state = Store.getState();
    const d = ui.logDraft;
    const div = Number(state.settings.wrongPenaltyDivisor) || 0;
    const sub = Store.getSubject(d.subjectId) || state.subjects[0];
    const tot = (Number(d.correct) || 0) + (Number(d.wrong) || 0) + (Number(d.blank) || 0);
    const net = Analyzer.calcNet(d.correct, d.wrong, div);
    const acc = Analyzer.calcAccuracy(d.correct, tot);

    const subOpts = state.subjects.map((s) =>
      '<option value="' + esc(s.id) + '"' + (s.id === d.subjectId ? ' selected' : '') + '>' + esc(s.shortName) + '</option>'
    ).join('');
    const topicOpts = sub.topics.map((t) =>
      '<option value="' + esc(t.id) + '"' + (t.id === d.topicId ? ' selected' : '') + '>' + esc(t.name) + '</option>'
    ).join('') + '<option value="__new__"' + (d.topicId === '__new__' ? ' selected' : '') + '>➕ Yeni konu yaz...</option>';

    const tagChips = Curriculum.ERROR_TAGS.map((t) => {
      const active = d.errorTags.includes(t.id);
      return '<button type="button" class="chip-btn' + (active ? ' active-danger' : '') + '" data-action="toggle-log-tag" data-tag="' + t.id + '">' + esc(t.label) + '</button>';
    }).join('');

    return (
      '<div class="modal-panel">' +
      '<div class="modal-head"><h3 class="modal-title">' + (ui.editingLogId ? 'Soru Kaydını Düzenle' : 'Hızlı Soru Ekle') + '</h3>' +
      '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="form-grid">' +
      '<div class="form-field"><label class="form-label">Ders</label><select data-log-field="subjectId">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Tarih</label><input type="date" data-log-field="date" value="' + esc(d.date) + '"></div>' +
      '<div class="form-field full"><label class="form-label">Konu</label><select data-log-field="topicId">' + topicOpts + '</select></div>' +
      (d.topicId === '__new__' ? '<div class="form-field full"><label class="form-label">Yeni Konu Adı</label><input type="text" data-log-field="newTopicName" placeholder="Ör. 657 Sayılı Devlet Memurları Kanunu" value="' + esc(d.newTopicName) + '"></div>' : '') +
      '</div>' +
      '<div class="dyb-grid">' +
      dybBoxHtml('correct', 'DOĞRU', d.correct) +
      dybBoxHtml('wrong', 'YANLIŞ', d.wrong) +
      dybBoxHtml('blank', 'BOŞ', d.blank) +
      '</div>' +
      '<div class="live-preview-strip" id="logLivePreview">' +
      '<div class="lp-item"><div class="lp-label">TOPLAM</div><div class="lp-val tabular" id="lpTot">' + tot + '</div></div>' +
      '<div class="lp-item"><div class="lp-label">NET</div><div class="lp-val tabular" id="lpNet">' + fmtNum(net, 2) + '</div></div>' +
      '<div class="lp-item"><div class="lp-label">BAŞARI</div><div class="lp-val tabular" id="lpAcc">' + (acc !== null ? '%' + Math.round(acc) : '—') + '</div></div>' +
      '</div>' +
      '<div class="form-grid">' +
      '<div class="form-field"><label class="form-label">Süre (dk)</label><input type="number" min="0" max="300" data-log-field="durationMin" value="' + esc(d.durationMin) + '"></div>' +
      '<div class="form-field"><label class="form-label">Kaynak / Kitap</label><input type="text" data-log-field="source" placeholder="Ör. Pegem AGS" value="' + esc(d.source) + '"></div>' +
      '</div>' +
      '<div class="form-field"><label class="form-label">Hata Nedeni (varsa seç — analiz bunu kullanır)</label><div class="chip-group">' + tagChips + '</div></div>' +
      '<div class="form-field"><label class="form-label">Kısa Not</label><textarea rows="2" data-log-field="note" placeholder="Hangi soru tipinde zorlandın?">' + esc(d.note) + '</textarea></div>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-secondary" data-action="close-modal">Vazgeç</button>' +
      '<button type="button" class="btn btn-primary" data-action="save-log">' + (ui.editingLogId ? 'Güncelle' : 'Kaydet') + '</button>' +
      '</div></div>'
    );
  }

  function dybBoxHtml(field, label, val) {
    return (
      '<div class="dyb-box ' + field + '">' +
      '<div class="dyb-title">' + label + '</div>' +
      '<input type="number" min="0" max="500" class="dyb-input tabular" data-log-field="' + field + '" value="' + val + '">' +
      '<div class="stepper-row">' +
      '<button type="button" class="step-btn" data-action="step-log" data-field="' + field + '" data-delta="-1">-1</button>' +
      '<button type="button" class="step-btn" data-action="step-log" data-field="' + field + '" data-delta="1">+1</button>' +
      '<button type="button" class="step-btn" data-action="step-log" data-field="' + field + '" data-delta="5">+5</button>' +
      '</div></div>'
    );
  }

  function refreshLogLivePreview() {
    const d = ui.logDraft;
    if (!d) return;
    const div = Number(Store.getState().settings.wrongPenaltyDivisor) || 0;
    const tot = (Number(d.correct) || 0) + (Number(d.wrong) || 0) + (Number(d.blank) || 0);
    const net = Analyzer.calcNet(d.correct, d.wrong, div);
    const acc = Analyzer.calcAccuracy(d.correct, tot);
    const elT = document.getElementById('lpTot');
    const elN = document.getElementById('lpNet');
    const elA = document.getElementById('lpAcc');
    if (elT) elT.textContent = tot;
    if (elN) elN.textContent = fmtNum(net, 2);
    if (elA) elA.textContent = acc !== null ? '%' + Math.round(acc) : '—';
  }

  function renderWizardModal() {
    const state = Store.getState();
    const cfg = state.planConfig;
    const dayPairs = [[1,'Pzt'],[2,'Sal'],[3,'Çar'],[4,'Per'],[5,'Cum'],[6,'Cmt'],[0,'Paz']];
    const modeCards = Object.values(Planner.MODE_META).map((m) => (
      '<button type="button" class="subject-tile' + (cfg.mode === m.id ? ' active' : '') + '" data-action="wizard-mode" data-mode="' + m.id + '">' +
      '<div style="font-weight:700;font-size:0.94rem">' + esc(m.label) + '</div>' +
      '<div class="muted" style="font-size:0.78rem">' + esc(m.desc) + '</div></button>'
    )).join('');

    const dayChips = dayPairs.map(([jsDay, lbl]) => {
      const act = cfg.activeDays.includes(jsDay);
      return '<button type="button" class="chip-btn' + (act ? ' active' : '') + '" data-action="wizard-day" data-day="' + jsDay + '">' + lbl + '</button>';
    }).join('');

    const focusChips = state.subjects.map((s) => {
      const act = (cfg.focusSubjectIds || []).includes(s.id);
      return '<button type="button" class="chip-btn' + (act ? ' active' : '') + '" data-action="wizard-focus" data-subject="' + esc(s.id) + '">' + esc(s.shortName) + '</button>';
    }).join('');

    return (
      '<div class="modal-panel wide">' +
      '<div class="modal-head"><h3 class="modal-title">✨ Akıllı Program Sihirbazı</h3>' +
      '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="form-field"><label class="form-label">Çalışma Stratejisi</label><div class="grid-2">' + modeCards + '</div></div>' +
      '<div class="form-field"><label class="form-label">Hangi günler çalışacaksın?</label><div class="chip-group">' + dayChips + '</div></div>' +
      '<div class="form-grid">' +
      '<div class="form-field"><label class="form-label">Günlük Çalışma Süresi (dk)</label><input type="number" min="60" max="480" step="15" data-wizard-field="dailyMinutes" value="' + cfg.dailyMinutes + '"></div>' +
      '<div class="form-field"><label class="form-label">Günlük Soru Hedefi</label><input type="number" min="20" max="300" step="10" data-wizard-field="dailyQuestions" value="' + cfg.dailyQuestions + '"></div>' +
      '</div>' +
      '<div class="form-field"><label class="form-label">Ekstra Odak Dersleri (boş bırakırsan analiz otomatik seçer)</label><div class="chip-group">' + focusChips + '</div></div>' +
      '<label style="display:flex;align-items:center;gap:10px;font-weight:600;cursor:pointer">' +
      '<input type="checkbox" style="width:20px;height:20px;min-height:20px" data-wizard-field="includeWeeklyMock"' + (cfg.includeWeeklyMock ? ' checked' : '') + '>' +
      '<span>Son aktif güne AGS Genel Denemesi (80 Soru / 110 Dk) + Yanlış Analizi ekle</span></label>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-secondary" data-action="close-modal">Vazgeç</button>' +
      '<button type="button" class="btn btn-primary" data-action="wizard-generate">✨ Programı Oluştur</button>' +
      '</div></div>'
    );
  }

  function openMockModal() {
    const state = Store.getState();
    ui.mockDraft = {
      title: 'AGS Denemesi #' + (state.mockExams.length + 1),
      date: Store.todayISO(),
      type: 'AGS',
      durationMin: 110,
      note: '',
      rows: state.subjects.map((s) => ({
        subjectId: s.id,
        name: s.shortName,
        isOabt: s.isOabt,
        maxQ: s.examQuestions,
        correct: 0,
        wrong: 0,
        blank: 0
      }))
    };
    ui.activeModal = 'mock';
    renderModal();
  }

  function renderMockModal() {
    const d = ui.mockDraft;
    const rows = d.rows.filter((r) => d.type === 'OABT' ? r.isOabt : !r.isOabt);
    const inputRows = rows.map((r) => (
      '<div class="mock-input-row">' +
      '<div style="font-weight:700;font-size:0.86rem">' + esc(r.name) + ' <span class="muted">(' + r.maxQ + ')</span></div>' +
      '<input type="number" min="0" max="100" placeholder="D" data-mock-sub="' + esc(r.subjectId) + '" data-mock-k="correct" value="' + r.correct + '">' +
      '<input type="number" min="0" max="100" placeholder="Y" data-mock-sub="' + esc(r.subjectId) + '" data-mock-k="wrong" value="' + r.wrong + '">' +
      '<input type="number" min="0" max="100" placeholder="B" data-mock-sub="' + esc(r.subjectId) + '" data-mock-k="blank" value="' + r.blank + '">' +
      '</div>'
    )).join('');

    return (
      '<div class="modal-panel wide">' +
      '<div class="modal-head"><h3 class="modal-title">Yeni Deneme Sınavı Kaydet</h3>' +
      '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="form-grid">' +
      '<div class="form-field full"><label class="form-label">Deneme Adı</label><input type="text" data-mock-field="title" value="' + esc(d.title) + '"></div>' +
      '<div class="form-field"><label class="form-label">Tarih</label><input type="date" data-mock-field="date" value="' + esc(d.date) + '"></div>' +
      '<div class="form-field"><label class="form-label">Süre (dk)</label><input type="number" min="10" max="240" data-mock-field="durationMin" value="' + d.durationMin + '"></div>' +
      '</div>' +
      '<div class="mock-input-row" style="font-size:0.75rem;color:var(--text-muted);font-weight:700"><div>DERS</div><div>DOĞRU</div><div>YANLIŞ</div><div>BOŞ</div></div>' +
      inputRows +
      '<div class="form-field"><label class="form-label">Deneme Analiz Notu</label><textarea rows="2" data-mock-field="note" placeholder="Zaman yönetimi ve dikkat çeken eksikler...">' + esc(d.note) + '</textarea></div>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-secondary" data-action="close-modal">Vazgeç</button>' +
      '<button type="button" class="btn btn-primary" data-action="save-mock">Denemeyi Kaydet</button>' +
      '</div></div>'
    );
  }

  function renderAddBlockModal() {
    const state = Store.getState();
    const d = ui.blockDraft;
    const subOpts = state.subjects.map((s) =>
      '<option value="' + esc(s.id) + '"' + (s.id === d.subjectId ? ' selected' : '') + '>' + esc(s.shortName) + '</option>'
    ).join('');
    const sub = Store.getSubject(d.subjectId) || state.subjects[0];
    const topicOpts = '<option value="">(Genel)</option>' + sub.topics.map((t) =>
      '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>'
    ).join('');

    return (
      '<div class="modal-panel">' +
      '<div class="modal-head"><h3 class="modal-title">Manuel Çalışma Bloğu Ekle</h3>' +
      '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="form-grid">' +
      '<div class="form-field"><label class="form-label">Zaman Dilimi</label><select data-blk-field="slot"><option>Sabah</option><option>Öğle</option><option selected>Akşam</option><option>Gece</option></select></div>' +
      '<div class="form-field"><label class="form-label">Blok Türü</label><select data-blk-field="type"><option value="learning">Yeni Konu</option><option value="weakness">Eksik Kapatma</option><option value="review">Aralıklı Tekrar</option><option value="speed">Hız Testi</option></select></div>' +
      '<div class="form-field"><label class="form-label">Ders</label><select data-blk-field="subjectId">' + subOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label">Konu</label><select data-blk-field="topicId">' + topicOpts + '</select></div>' +
      '<div class="form-field full"><label class="form-label">Başlık</label><input type="text" data-blk-field="title" placeholder="Ör. Ölçme - Madde Analizi Soru Çözümü" value="' + esc(d.title) + '"></div>' +
      '<div class="form-field"><label class="form-label">Süre (dk)</label><input type="number" min="10" max="240" data-blk-field="minutes" value="' + d.minutes + '"></div>' +
      '<div class="form-field"><label class="form-label">Hedef Soru</label><input type="number" min="0" max="200" data-blk-field="targetQuestions" value="' + d.targetQuestions + '"></div>' +
      '</div></div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-secondary" data-action="close-modal">Vazgeç</button>' +
      '<button type="button" class="btn btn-primary" data-action="save-block">Bloğu Ekle</button>' +
      '</div></div>'
    );
  }

  function renderSubjectModal() {
    const state = Store.getState();
    const presets = Curriculum.OABT_PRESETS.map((p) =>
      '<option value="' + esc(p.id) + '">' + esc(p.label) + '</option>'
    ).join('');
    return (
      '<div class="modal-panel">' +
      '<div class="modal-head"><h3 class="modal-title">Yeni Ders Ekle / ÖABT Yönet</h3>' +
      '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-modal">✕</button></div>' +
      '<div class="modal-body">' +
      '<form class="form-grid" data-form="add-subject">' +
      '<div class="form-field full"><label class="form-label">Özel Ders Adı</label><input type="text" name="name" placeholder="Ör. YDS / Alan Tekrarı" required></div>' +
      '<div class="form-field"><label class="form-label">Kısa Ad</label><input type="text" name="shortName" placeholder="Ör. YDS"></div>' +
      '<div class="form-field"><label class="form-label">Soru Sayısı</label><input type="number" name="examQuestions" min="1" max="100" value="10"></div>' +
      '<div class="form-field full"><button type="submit" class="btn btn-primary">+ Yeni Ders Ekle</button></div>' +
      '</form>' +
      '<hr style="border:0;border-top:1px solid var(--border);margin:6px 0">' +
      '<div class="form-field"><label class="form-label">🎓 ÖABT (50 Soru) Şablonu</label>' +
      '<div class="inline-add-row">' +
      '<select id="oabtPresetSelect">' + presets + '</select>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="enable-oabt">' + (state.settings.includeOabt ? 'Güncelle' : 'ÖABT Ekle') + '</button>' +
      '</div>' +
      (state.settings.includeOabt ? '<button type="button" class="btn btn-danger btn-xs" style="align-self:flex-start;margin-top:6px" data-action="disable-oabt">ÖABT Dersini Kaldır</button>' : '') +
      '</div></div></div>'
    );
  }

  function renderModal() {
    const root = document.getElementById('modalRoot');
    if (!ui.activeModal) {
      root.classList.add('hidden');
      root.setAttribute('aria-hidden', 'true');
      root.innerHTML = '';
      return;
    }
    let html = '';
    if (ui.activeModal === 'log') html = renderLogModal();
    else if (ui.activeModal === 'wizard') html = renderWizardModal();
    else if (ui.activeModal === 'mock') html = renderMockModal();
    else if (ui.activeModal === 'block') html = renderAddBlockModal();
    else if (ui.activeModal === 'subject') html = renderSubjectModal();

    root.innerHTML = html;
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
  }

  // ========= DRAWERS =========
  function renderDrawer() {
    const root = document.getElementById('drawerRoot');
    if (!ui.drawerTopic && !ui.mobileMoreOpen) {
      root.classList.add('hidden');
      root.setAttribute('aria-hidden', 'true');
      root.innerHTML = '';
      return;
    }

    if (ui.mobileMoreOpen) {
      const moreIds = ['subjects', 'mocks', 'focus', 'settings'];
      root.innerHTML = (
        '<div class="drawer-panel">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<h3 class="modal-title">Diğer Bölümler</h3>' +
        '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-drawer">✕</button></div>' +
        moreIds.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id);
          return '<button type="button" class="nav-item' + (ui.view === id ? ' active' : '') + '" data-action="navigate" data-view="' + id + '">' +
            '<span class="nav-ico">' + item.icon + '</span><span>' + esc(item.label) + '</span></button>';
        }).join('') +
        '<hr style="border:0;border-top:1px solid var(--border);width:100%">' +
        '<button type="button" class="btn btn-secondary" data-action="toggle-theme">🌓 Tema Değiştir</button>' +
        '<button type="button" class="btn btn-secondary" data-action="print-page">🖨️ Yazdır / PDF</button>' +
        '</div>'
      );
      root.classList.remove('hidden');
      root.setAttribute('aria-hidden', 'false');
      return;
    }

    const analysis = getAnalysis();
    const t = analysis.topicStats.find((x) => x.subjectId === ui.drawerTopic.subjectId && x.id === ui.drawerTopic.topicId);
    if (!t) {
      ui.drawerTopic = null;
      return renderDrawer();
    }
    const errMeta = t.dominantErrorTag ? Curriculum.getErrorTag(t.dominantErrorTag) : null;
    root.innerHTML = (
      '<div class="drawer-panel">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">' +
      '<div>' +
      '<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px">' +
      '<span class="dot" style="background:' + esc(t.subjectColor) + '"></span>' +
      '<span class="muted" style="font-size:0.8rem;font-weight:700">' + esc(t.subjectName) + '</span>' +
      healthBadge(t.health) + '</div>' +
      '<h3 class="modal-title">' + esc(t.name) + '</h3>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-icon-only" data-action="close-drawer">✕</button>' +
      '</div>' +
      '<div class="grid-2">' +
      '<div class="kpi-tile"><div class="kpi-label">Çözülen Soru</div><div class="kpi-value tabular">' + t.solved + '</div><div class="kpi-foot">Hedef: ' + t.targetQuestions + '</div></div>' +
      '<div class="kpi-tile"><div class="kpi-label">Başarı Oranı</div><div class="kpi-value tabular">' + (t.accuracy !== null ? '%' + Math.round(t.accuracy) : '—') + '</div><div class="kpi-foot">Öncelik: ' + t.urgency + '/100</div></div>' +
      '</div>' +
      '<div class="topic-tip-box">' +
      '<strong>🧠 Koç Teşhisi:</strong><br>' + esc(t.prescription.headline) +
      (errMeta ? '<br><br><strong>En Sık Hata:</strong> ' + esc(errMeta.label) : '') +
      '</div>' +
      '<div><div class="form-label" style="margin-bottom:6px">📋 Böyle Çalışmalısın</div>' +
      '<ul class="pb-tactics">' + t.prescription.tactics.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '<div class="form-field"><label class="form-label">Konu Notlarım</label>' +
      '<textarea rows="3" data-action="set-topic-note" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '" placeholder="Püf noktalarını buraya not al...">' + esc(t.notes) + '</textarea></div>' +
      '<div style="display:flex;gap:8px;margin-top:auto;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-primary" style="flex:1" data-action="start-topic-quiz" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">✏️ Bu Konudan Test Çöz</button>' +
      '<button type="button" class="btn btn-secondary" data-action="open-log-modal" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '">+ Soru Ekle</button>' +
      '<button type="button" class="btn btn-secondary" data-action="timer-from-block" data-subject="' + esc(t.subjectId) + '" data-topic="' + esc(t.id) + '" data-min="25" data-title="' + esc(t.name) + '">⏱️ 25 dk</button>' +
      '</div></div>'
    );
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
  }

  // ========= MAIN RENDER =========
  function render() {
    applyTheme();
    const state = Store.getState();
    const analysis = Analyzer.analyze(state);
    renderChrome(analysis);

    const container = document.getElementById('viewContainer');
    let html = '';
    if (ui.view === 'dashboard') html = renderDashboard(state, analysis);
    else if (ui.view === 'planner') html = renderPlanner(state, analysis);
    else if (ui.view === 'practice') html = Practice ? Practice.render(state, analysis) : '';
    else if (ui.view === 'logs') html = renderLogs(state);
    else if (ui.view === 'subjects') html = renderSubjects(state, analysis);
    else if (ui.view === 'analysis') html = renderAnalysis(state, analysis);
    else if (ui.view === 'mocks') html = renderMocks(state, analysis);
    else if (ui.view === 'focus') html = renderFocus(state);
    else if (ui.view === 'settings') html = renderSettings(state);

    container.innerHTML = html;
    renderModal();
    renderDrawer();
  }

  // ========= DOWNLOAD HELPERS =========
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ========= EVENT DELEGATION =========
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) {
      // Close modal/drawer on backdrop click
      if (e.target.id === 'modalRoot') {
        ui.activeModal = null;
        renderModal();
      }
      if (e.target.id === 'drawerRoot') {
        ui.drawerTopic = null;
        ui.mobileMoreOpen = false;
        renderDrawer();
      }
      return;
    }

    const action = target.getAttribute('data-action');

    if (action && action.startsWith('practice-') && Practice) {
      if (Practice.handleClick(action, target, e)) return;
    }

    if (action === 'start-topic-quiz' && Practice) {
      ui.drawerTopic = null;
      ui.view = 'practice';
      Practice.startTopicQuiz(target.getAttribute('data-subject'), target.getAttribute('data-topic'));
      window.scrollTo(0, 0);
      return;
    }

    if (action === 'navigate') {
      ui.view = target.getAttribute('data-view');
      ui.mobileMoreOpen = false;
      window.scrollTo(0, 0);
      render();
    } else if (action === 'open-more') {
      ui.drawerTopic = null;
      ui.mobileMoreOpen = true;
      renderDrawer();
    } else if (action === 'close-modal') {
      ui.activeModal = null;
      renderModal();
    } else if (action === 'close-drawer') {
      ui.drawerTopic = null;
      ui.mobileMoreOpen = false;
      renderDrawer();
    } else if (action === 'toggle-theme') {
      const cur = Store.getState().settings.theme === 'dark' ? 'light' : 'dark';
      Store.updateSettings({ theme: cur });
      toast(cur === 'dark' ? 'Koyu mod açıldı' : 'Açık mod açıldı');
    } else if (action === 'print-page') {
      window.print();
    } else if (action === 'load-demo') {
      Store.loadDemoData();
      toast('18 günlük örnek AGS verisi yüklendi! 🎉');
    } else if (action === 'reset-all') {
      if (window.confirm('Tüm soru kayıtları, denemeler, notlar ve program silinecek. Emin misin?')) {
        Store.resetAllData();
        toast('Tüm veriler sıfırlandı.');
      }
    } else if (action === 'open-log-modal') {
      ui.drawerTopic = null;
      openLogModal({
        subjectId: target.getAttribute('data-subject'),
        topicId: target.getAttribute('data-topic')
      });
    } else if (action === 'log-from-block') {
      openLogModal({
        subjectId: target.getAttribute('data-subject'),
        topicId: target.getAttribute('data-topic'),
        durationMin: target.getAttribute('data-min')
      });
    } else if (action === 'edit-log') {
      openLogModal({ logId: target.getAttribute('data-id') });
    } else if (action === 'delete-log') {
      if (window.confirm('Bu soru kaydını silmek istiyor musun?')) {
        Store.deleteQuestionLog(target.getAttribute('data-id'));
        toast('Kayıt silindi.');
      }
    } else if (action === 'step-log') {
      const f = target.getAttribute('data-field');
      const delta = Number(target.getAttribute('data-delta')) || 0;
      ui.logDraft[f] = Math.max(0, (Number(ui.logDraft[f]) || 0) + delta);
      const inp = document.querySelector('[data-log-field="' + f + '"]');
      if (inp) inp.value = ui.logDraft[f];
      refreshLogLivePreview();
    } else if (action === 'toggle-log-tag') {
      const tag = target.getAttribute('data-tag');
      const idx = ui.logDraft.errorTags.indexOf(tag);
      if (idx === -1) ui.logDraft.errorTags.push(tag);
      else ui.logDraft.errorTags.splice(idx, 1);
      target.classList.toggle('active-danger', idx === -1);
    } else if (action === 'save-log') {
      const d = ui.logDraft;
      let topicId = d.topicId;
      if (topicId === '__new__') {
        const newName = (d.newTopicName || '').trim();
        if (!newName) {
          toast('Lütfen yeni konu adını yaz.');
          return;
        }
        const created = Store.addTopic(d.subjectId, { name: newName });
        topicId = created ? created.id : '';
      }
      if ((Number(d.correct) || 0) + (Number(d.wrong) || 0) + (Number(d.blank) || 0) <= 0) {
        toast('En az 1 soru (D/Y/B) girmelisin.');
        return;
      }
      if (ui.editingLogId) {
        Store.updateQuestionLog(ui.editingLogId, {
          date: d.date, subjectId: d.subjectId, topicId,
          correct: d.correct, wrong: d.wrong, blank: d.blank,
          durationMin: d.durationMin, source: d.source, errorTags: d.errorTags, note: d.note
        });
        toast('Soru kaydı güncellendi!');
      } else {
        Store.addQuestionLog({
          date: d.date, subjectId: d.subjectId, topicId,
          correct: d.correct, wrong: d.wrong, blank: d.blank,
          durationMin: d.durationMin, source: d.source, errorTags: d.errorTags, note: d.note
        });
        toast('Harika! Soru kaydı eklendi ✅');
      }
      ui.activeModal = null;
      renderModal();
    } else if (action === 'select-subject' || action === 'open-subject') {
      ui.selectedSubjectId = target.getAttribute('data-subject-id');
      ui.view = 'subjects';
      render();
    } else if (action === 'set-topic-filter') {
      ui.topicFilter = target.getAttribute('data-val');
      render();
    } else if (action === 'set-topic-confidence') {
      Store.updateTopic(target.getAttribute('data-subject'), target.getAttribute('data-topic'), {
        confidence: Number(target.getAttribute('data-val'))
      });
    } else if (action === 'delete-topic') {
      if (window.confirm('Bu konuyu ve bağlı soru kayıtlarını silmek istiyor musun?')) {
        Store.deleteTopic(target.getAttribute('data-subject'), target.getAttribute('data-topic'));
        toast('Konu silindi.');
      }
    } else if (action === 'delete-subject') {
      if (window.confirm('Bu dersi ve tüm konularını silmek istiyor musun?')) {
        Store.deleteSubject(target.getAttribute('data-subject-id'));
        toast('Ders silindi.');
      }
    } else if (action === 'open-subject-modal') {
      ui.activeModal = 'subject';
      renderModal();
    } else if (action === 'enable-oabt') {
      const sel = document.getElementById('oabtPresetSelect');
      const preset = Curriculum.OABT_PRESETS.find((p) => p.id === (sel ? sel.value : 'sinif'));
      if (preset) {
        Store.toggleOabtSubject(true, preset.label, preset.topics);
        ui.selectedSubjectId = 'oabt';
        toast('ÖABT (' + preset.label + ') eklendi!');
      }
      ui.activeModal = null;
      render();
    } else if (action === 'disable-oabt') {
      Store.toggleOabtSubject(false, '', []);
      ui.activeModal = null;
      toast('ÖABT dersi kaldırıldı.');
      render();
    } else if (action === 'open-topic-drawer') {
      ui.mobileMoreOpen = false;
      ui.drawerTopic = {
        subjectId: target.getAttribute('data-subject'),
        topicId: target.getAttribute('data-topic')
      };
      renderDrawer();
    } else if (action === 'select-plan-day') {
      ui.selectedPlanDay = Number(target.getAttribute('data-day'));
      render();
    } else if (action === 'toggle-block') {
      Store.togglePlanBlock(Number(target.getAttribute('data-day')), target.getAttribute('data-block'));
    } else if (action === 'delete-block') {
      Store.deletePlanBlock(Number(target.getAttribute('data-day')), target.getAttribute('data-block'));
      toast('Blok silindi.');
    } else if (action === 'open-wizard-modal') {
      ui.activeModal = 'wizard';
      renderModal();
    } else if (action === 'wizard-mode') {
      Store.updatePlanConfig({ mode: target.getAttribute('data-mode') });
      renderModal();
    } else if (action === 'wizard-day') {
      const d = Number(target.getAttribute('data-day'));
      const cur = Store.getState().planConfig.activeDays.slice();
      const idx = cur.indexOf(d);
      if (idx === -1) cur.push(d);
      else if (cur.length > 1) cur.splice(idx, 1);
      Store.updatePlanConfig({ activeDays: cur });
      renderModal();
    } else if (action === 'wizard-focus') {
      const sid = target.getAttribute('data-subject');
      const cur = (Store.getState().planConfig.focusSubjectIds || []).slice();
      const idx = cur.indexOf(sid);
      if (idx === -1) cur.push(sid);
      else cur.splice(idx, 1);
      Store.updatePlanConfig({ focusSubjectIds: cur });
      renderModal();
    } else if (action === 'wizard-generate' || action === 'generate-plan-now') {
      const state = Store.getState();
      const plan = Planner.generateWeeklyPlan(state, Analyzer.analyze(state));
      Store.setWeeklyPlan(plan);
      ui.activeModal = null;
      ui.view = 'planner';
      ui.selectedPlanDay = (new Date().getDay() + 6) % 7;
      toast('Haftalık programın analizine göre oluşturuldu! ✨');
      render();
    } else if (action === 'open-add-block-modal') {
      const state = Store.getState();
      ui.blockDraft = {
        dayIndex: Number(target.getAttribute('data-day')),
        slot: 'Akşam',
        type: 'learning',
        subjectId: state.subjects[0].id,
        topicId: '',
        title: '',
        minutes: 40,
        targetQuestions: 20
      };
      ui.activeModal = 'block';
      renderModal();
    } else if (action === 'save-block') {
      const d = ui.blockDraft;
      if (!d.title.trim()) {
        const t = Store.getTopic(d.subjectId, d.topicId);
        d.title = t ? t.name : 'Özel Çalışma Bloğu';
      }
      Store.addCustomPlanBlock(d.dayIndex, d);
      ui.activeModal = null;
      toast('Çalışma bloğu eklendi!');
    } else if (action === 'open-mock-modal') {
      openMockModal();
    } else if (action === 'save-mock') {
      const d = ui.mockDraft;
      const breakdown = d.rows.map((r) => ({
        subjectId: r.subjectId,
        correct: Number(r.correct) || 0,
        wrong: Number(r.wrong) || 0,
        blank: Number(r.blank) || 0
      }));
      const total = breakdown.reduce((a, b) => a + b.correct + b.wrong + b.blank, 0);
      if (total <= 0) {
        toast('Lütfen en az 1 dersin sonucunu gir.');
        return;
      }
      Store.addMockExam({
        title: d.title, date: d.date, type: d.type,
        durationMin: d.durationMin, breakdown, note: d.note
      });
      ui.activeModal = null;
      toast('Deneme kaydedildi! 🎯');
    } else if (action === 'delete-mock') {
      if (window.confirm('Bu denemeyi silmek istiyor musun?')) {
        Store.deleteMockExam(target.getAttribute('data-id'));
        toast('Deneme silindi.');
      }
    } else if (action === 'timer-from-block') {
      const min = Number(target.getAttribute('data-min')) || 25;
      Timer.startCustom(min, target.getAttribute('data-subject'), target.getAttribute('data-topic'), target.getAttribute('data-title'));
      ui.drawerTopic = null;
      ui.view = 'focus';
      render();
      toast('Zamanlayıcı başlatıldı (' + min + ' dk)');
    } else if (action === 'timer-preset') {
      Timer.setPreset(target.getAttribute('data-preset'));
      render();
    } else if (action === 'timer-toggle') {
      if (Timer.getSnapshot().running) Timer.pause();
      else Timer.start();
    } else if (action === 'timer-reset') {
      Timer.reset();
    } else if (action === 'timer-save-log') {
      const snap = Timer.getSnapshot();
      const mins = Math.max(1, snap.elapsedMinutes);
      Timer.pause();
      Store.addStudySession({
        subjectId: snap.subjectId,
        topicId: snap.topicId,
        minutes: mins,
        mode: snap.type
      });
      Timer.reset();
      toast(mins + ' dk odak kaydedildi!');
      openLogModal({ subjectId: snap.subjectId, topicId: snap.topicId, durationMin: mins });
    } else if (action === 'export-json') {
      downloadFile('ags-akademi-yedek-' + Store.todayISO() + '.json', Store.exportJSON(), 'application/json');
      toast('JSON yedeği indirildi!');
    } else if (action === 'export-csv') {
      downloadFile('ags-soru-dokumu-' + Store.todayISO() + '.csv', Store.exportCSV(), 'text/csv;charset=utf-8');
      toast('CSV dosyası indirildi!');
    }
  });

  // Input & Change handlers
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (Practice && Practice.handleChange(el)) return;
    const action = el.getAttribute('data-action');
    const filterKey = el.getAttribute('data-filter');

    if (filterKey) {
      ui.logFilters[filterKey] = el.value;
      if (filterKey === 'subjectId') ui.logFilters.topicId = '';
      render();
      return;
    }

    if (el.hasAttribute('data-log-field') && ui.logDraft) {
      const f = el.getAttribute('data-log-field');
      ui.logDraft[f] = el.value;
      if (f === 'subjectId') {
        const s = Store.getSubject(el.value);
        ui.logDraft.topicId = s && s.topics[0] ? s.topics[0].id : '';
        renderModal();
      } else if (f === 'topicId') {
        renderModal();
      } else {
        refreshLogLivePreview();
      }
      return;
    }

    if (el.hasAttribute('data-wizard-field')) {
      const f = el.getAttribute('data-wizard-field');
      const val = el.type === 'checkbox' ? el.checked : Number(el.value);
      Store.updatePlanConfig({ [f]: val });
      return;
    }

    if (el.hasAttribute('data-blk-field') && ui.blockDraft) {
      const f = el.getAttribute('data-blk-field');
      ui.blockDraft[f] = el.value;
      if (f === 'subjectId') renderModal();
      return;
    }

    if (el.hasAttribute('data-mock-field') && ui.mockDraft) {
      ui.mockDraft[el.getAttribute('data-mock-field')] = el.value;
      return;
    }

    if (el.hasAttribute('data-mock-sub') && ui.mockDraft) {
      const sid = el.getAttribute('data-mock-sub');
      const k = el.getAttribute('data-mock-k');
      const row = ui.mockDraft.rows.find((r) => r.subjectId === sid);
      if (row) row[k] = Math.max(0, Number(el.value) || 0);
      return;
    }

    if (action === 'set-topic-status') {
      Store.updateTopic(el.getAttribute('data-subject'), el.getAttribute('data-topic'), { status: el.value });
      toast('Konu durumu güncellendi.');
    } else if (action === 'set-topic-target') {
      Store.updateTopic(el.getAttribute('data-subject'), el.getAttribute('data-topic'), {
        targetQuestions: Math.max(10, Number(el.value) || 100)
      });
    } else if (action === 'set-topic-note') {
      Store.updateTopic(el.getAttribute('data-subject'), el.getAttribute('data-topic'), { notes: el.value });
    } else if (action === 'move-block') {
      Store.movePlanBlock(Number(el.getAttribute('data-day')), el.getAttribute('data-block'), Number(el.value));
      toast('Blok taşındı.');
    } else if (action === 'timer-target-subject') {
      Timer.setTarget(el.value, '');
      render();
    } else if (action === 'timer-target-topic') {
      Timer.setTarget(Timer.getSnapshot().subjectId, el.value);
    } else if (action === 'import-json') {
      const file = el.files && el.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importJSON(String(reader.result));
          toast('Yedek başarıyla geri yüklendi! 🎉');
        } catch (err) {
          toast('Yedek dosyası okunamadı.');
        }
      };
      reader.readAsText(file);
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (Practice && Practice.handleInput(el)) return;
    if (el.getAttribute('data-filter') === 'query') {
      ui.logFilters.query = el.value;
      // Preserve focus position during quick search
      const pos = el.selectionStart;
      render();
      const next = document.querySelector('[data-filter="query"]');
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (err) {}
      }
    } else if (el.hasAttribute('data-log-field') && ui.logDraft) {
      const f = el.getAttribute('data-log-field');
      ui.logDraft[f] = el.value;
      if (['correct', 'wrong', 'blank'].includes(f)) refreshLogLivePreview();
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    const formType = form.getAttribute('data-form');
    if (!formType) return;
    e.preventDefault();
    const fd = new FormData(form);

    if (Practice && Practice.handleSubmit(formType, form, fd)) return;

    if (formType === 'add-topic') {
      const sid = form.getAttribute('data-subject');
      const name = String(fd.get('topicName') || '').trim();
      if (!name) return;
      Store.addTopic(sid, { name });
      toast('Yeni konu eklendi!');
    } else if (formType === 'add-subject') {
      const name = String(fd.get('name') || '').trim();
      if (!name) return;
      const created = Store.addSubject({
        name,
        shortName: String(fd.get('shortName') || name).trim(),
        examQuestions: Number(fd.get('examQuestions')) || 5
      });
      ui.selectedSubjectId = created.id;
      ui.activeModal = null;
      ui.view = 'subjects';
      toast('Yeni ders eklendi!');
      render();
    } else if (formType === 'save-settings') {
      Store.updateSettings({
        userName: String(fd.get('userName') || '').trim(),
        examDate: String(fd.get('examDate') || Store.getState().settings.examDate),
        targetNet: Number(fd.get('targetNet')) || 65,
        dailyQuestionGoal: Number(fd.get('dailyQuestionGoal')) || 100,
        dailyMinutesGoal: Number(fd.get('dailyMinutesGoal')) || 180,
        wrongPenaltyDivisor: Number(fd.get('wrongPenaltyDivisor'))
      });
      toast('Ayarlar kaydedildi! ✅');
    }
  });

  // Practice Studio Hooks
  if (Practice && typeof Practice.configure === 'function') {
    Practice.configure({
      onRender: () => render(),
      onToast: (m) => toast(m),
      onNavigate: (viewId) => {
        ui.view = viewId;
        window.scrollTo(0, 0);
        render();
      }
    });
  }

  // Store & Timer Subscriptions
  Store.subscribe(() => render());
  Timer.subscribe(() => updateMiniTimers());

  // Guarded Service Worker Registration (safe for file://)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Initial Render
  render();
})();

