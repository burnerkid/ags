(function () {
  window.AGS = window.AGS || {};

  function calcNet(correct, wrong, divisor) {
    const c = Number(correct) || 0;
    const w = Number(wrong) || 0;
    const d = Number(divisor) || 0;
    return c - (d > 0 ? w / d : 0);
  }

  function calcAccuracy(correct, total) {
    const t = Number(total) || 0;
    if (t <= 0) return null;
    return (Number(correct) || 0) / t * 100;
  }

  function daysBetweenISO(fromISO, toISO) {
    if (!fromISO || !toISO) return null;
    const a = fromISO.split('-').map(Number);
    const b = toISO.split('-').map(Number);
    const d1 = new Date(a[0], a[1] - 1, a[2]);
    const d2 = new Date(b[0], b[1] - 1, b[2]);
    return Math.round((d2 - d1) / 86400000);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function buildTopicPrescription(topic, subject, stats, dominantError, daysSince) {
    const tactics = [];
    const catTactics = window.AGS.Curriculum.CATEGORY_TACTICS[topic.category] || window.AGS.Curriculum.CATEGORY_TACTICS.kavram;
    const acc = stats.accuracy;
    const errMeta = dominantError ? window.AGS.Curriculum.getErrorTag(dominantError) : null;
    let headline = '';

    if (stats.solved === 0) {
      headline = 'Henüz başlanmadı — önce temel özet çıkarıp ilk 25 soruluk taramayı yap.';
      tactics.push(topic.studyTip || catTactics[0]);
      tactics.push('İlk çalışma sonunda 20-25 soruluk kolay-orta tarama testiyle başlangıç seviyeni ölç.');
      tactics.push(catTactics[1]);
    } else if (acc !== null && acc < 60) {
      headline = 'Kritik eksik! Başarı %' + Math.round(acc) + ' — doğrudan soru çözmeye devam etmek yerine konu boşluğunu kapat.';
      tactics.push('Konu anlatımından sadece yanlış yaptığın alt başlıkları 30 dk yeniden çalış.');
      if (errMeta) tactics.push(errMeta.advice);
      tactics.push(topic.studyTip || catTactics[0]);
    } else if (acc !== null && acc < 75) {
      headline = 'Gelişim alanı (%' + Math.round(acc) + '). Küçük dokunuşlarla hızlı net artışı sağlayabileceğin yüksek getirili konu.';
      if (errMeta) tactics.push(errMeta.advice);
      tactics.push(topic.studyTip || catTactics[1]);
      tactics.push('Yanlış sorulardan 10 dakikalık mini tekrar notu çıkarıp 3 gün sonra tekrar test çöz.');
    } else if (daysSince !== null && daysSince >= 10) {
      headline = 'Unutma riski! ' + daysSince + ' gündür çalışmadın; güçlü seviyeni korumak için hızlı hatırlama şart.';
      tactics.push('15 dk kendi notlarını / yanlış defterini sesli gözden geçir.');
      tactics.push('Süreli 15-20 soruluk karma tekrar testi çözerek refleksi canlı tut.');
      tactics.push(topic.studyTip || catTactics[2]);
    } else if (stats.paceSec !== null && stats.paceSec > 105) {
      headline = 'Doğruluk iyi ama çözüm hızı yavaş (~' + Math.round(stats.paceSec) + ' sn/soru).';
      tactics.push('Turlama tekniğini uygula: takıldığın soruda 75 saniyeyi geçme.');
      tactics.push('20 soruluk blokları 22 dakikaya sığdırma antrenmanı yap.');
      tactics.push(catTactics[2]);
    } else {
      headline = 'İyi gidiyorsun (%' + (acc !== null ? Math.round(acc) : 0) + '). Düzenli aralıklı tekrar ile bu konuyu net deposu yap.';
      tactics.push('Haftada 1 kez 15 soruluk süreli karma testle hızını ve dikkati koru.');
      tactics.push(topic.studyTip || catTactics[2]);
    }

    return {
      headline,
      tactics: tactics.slice(0, 3)
    };
  }

  function analyze(state) {
    const today = window.AGS.Store.todayISO();
    const divisor = Number(state.settings.wrongPenaltyDivisor) || 0;
    const logs = state.questionLogs || [];
    const subjects = state.subjects || [];
    const sessions = state.studySessions || [];
    const mockExams = state.mockExams || [];
    const agsExamQuestionsTotal = subjects
      .filter((s) => !s.isOabt)
      .reduce((acc, s) => acc + (Number(s.examQuestions) || 0), 0) || 80;

    // Accumulators
    const globalErrorCounts = {};
    window.AGS.Curriculum.ERROR_TAGS.forEach((t) => { globalErrorCounts[t.id] = 0; });

    const subjectAgg = {};
    const topicAgg = {};

    subjects.forEach((s) => {
      subjectAgg[s.id] = {
        correct: 0, wrong: 0, blank: 0, solved: 0,
        recentCorrect: 0, recentSolved: 0,
        durationMin: 0, timedQuestions: 0,
        errorCounts: {}
      };
      s.topics.forEach((t) => {
        topicAgg[s.id + '::' + t.id] = {
          correct: 0, wrong: 0, blank: 0, solved: 0,
          recentCorrect: 0, recentSolved: 0,
          durationMin: 0, timedQuestions: 0,
          errorCounts: {},
          lastLogDate: t.lastStudiedAt || null
        };
      });
    });

    let totalCorrect = 0;
    let totalWrong = 0;
    let totalBlank = 0;
    let totalSolved = 0;
    let todaySolved = 0;
    let weekSolved = 0;
    let totalTimedQ = 0;
    let totalTimedMin = 0;
    let totalLogMinutes = 0;

    const dailyMap = {};
    const activeDates = new Set();

    logs.forEach((l) => {
      const c = Number(l.correct) || 0;
      const w = Number(l.wrong) || 0;
      const b = Number(l.blank) || 0;
      const tot = c + w + b;
      const dur = Number(l.durationMin) || 0;
      const age = daysBetweenISO(l.date, today);
      const isRecent = age !== null && age >= 0 && age <= 14;

      totalCorrect += c;
      totalWrong += w;
      totalBlank += b;
      totalSolved += tot;
      totalLogMinutes += dur;
      if (dur > 0 && tot > 0) {
        totalTimedQ += tot;
        totalTimedMin += dur;
      }
      if (l.date === today) todaySolved += tot;
      if (age !== null && age >= 0 && age < 7) weekSolved += tot;

      activeDates.add(l.date);
      if (!dailyMap[l.date]) {
        dailyMap[l.date] = { solved: 0, correct: 0, wrong: 0, blank: 0, minutes: 0 };
      }
      dailyMap[l.date].solved += tot;
      dailyMap[l.date].correct += c;
      dailyMap[l.date].wrong += w;
      dailyMap[l.date].blank += b;
      dailyMap[l.date].minutes += dur;

      if (Array.isArray(l.errorTags)) {
        l.errorTags.forEach((tag) => {
          globalErrorCounts[tag] = (globalErrorCounts[tag] || 0) + 1;
        });
      }

      const sAgg = subjectAgg[l.subjectId];
      if (sAgg) {
        sAgg.correct += c;
        sAgg.wrong += w;
        sAgg.blank += b;
        sAgg.solved += tot;
        sAgg.durationMin += dur;
        if (dur > 0 && tot > 0) sAgg.timedQuestions += tot;
        if (isRecent) {
          sAgg.recentCorrect += c;
          sAgg.recentSolved += tot;
        }
        if (Array.isArray(l.errorTags)) {
          l.errorTags.forEach((tag) => {
            sAgg.errorCounts[tag] = (sAgg.errorCounts[tag] || 0) + 1;
          });
        }
      }

      const tKey = l.subjectId + '::' + l.topicId;
      const tAgg = topicAgg[tKey];
      if (tAgg) {
        tAgg.correct += c;
        tAgg.wrong += w;
        tAgg.blank += b;
        tAgg.solved += tot;
        tAgg.durationMin += dur;
        if (dur > 0 && tot > 0) tAgg.timedQuestions += tot;
        if (isRecent) {
          tAgg.recentCorrect += c;
          tAgg.recentSolved += tot;
        }
        if (!tAgg.lastLogDate || l.date > tAgg.lastLogDate) tAgg.lastLogDate = l.date;
        if (Array.isArray(l.errorTags)) {
          l.errorTags.forEach((tag) => {
            tAgg.errorCounts[tag] = (tAgg.errorCounts[tag] || 0) + 1;
          });
        }
      }
    });

    let totalSessionMinutes = 0;
    sessions.forEach((se) => {
      totalSessionMinutes += Number(se.minutes) || 0;
      activeDates.add(se.date);
      if (!dailyMap[se.date]) {
        dailyMap[se.date] = { solved: 0, correct: 0, wrong: 0, blank: 0, minutes: 0 };
      }
      dailyMap[se.date].minutes += Number(se.minutes) || 0;
    });

    // Streak calculation
    let streakDays = 0;
    let cursor = today;
    if (!activeDates.has(cursor)) {
      const yesterday = window.AGS.Store.addDaysISO(today, -1);
      if (activeDates.has(yesterday)) cursor = yesterday;
    }
    while (activeDates.has(cursor)) {
      streakDays += 1;
      cursor = window.AGS.Store.addDaysISO(cursor, -1);
    }

    // Subject & Topic Diagnostics
    const subjectStats = [];
    const topicStats = [];
    let projectedAgsNet = 0;
    let hasAnyAgsData = false;
    let coveredTopicRatioSum = 0;
    let totalTopicCount = 0;

    subjects.forEach((s) => {
      const agg = subjectAgg[s.id];
      const net = calcNet(agg.correct, agg.wrong, divisor);
      const accuracy = calcAccuracy(agg.correct, agg.solved);
      const recentAccuracy = calcAccuracy(agg.recentCorrect, agg.recentSolved);
      const avgSecPerQ = agg.timedQuestions > 0 ? (agg.durationMin * 60) / agg.timedQuestions : null;
      const idealSecPerQ = s.isOabt ? 90 : 82.5;
      let paceStatus = 'Bilinmiyor';
      if (avgSecPerQ !== null) {
        if (avgSecPerQ <= idealSecPerQ * 0.92) paceStatus = 'Hızlı';
        else if (avgSecPerQ <= idealSecPerQ * 1.15) paceStatus = 'İdeal';
        else paceStatus = 'Yavaş';
      }

      const domErr = Object.keys(agg.errorCounts).sort((a, b) => agg.errorCounts[b] - agg.errorCounts[a])[0] || null;
      const startedTopics = s.topics.filter((t) => {
        const ta = topicAgg[s.id + '::' + t.id];
        return ta && (ta.solved > 0 || t.status === 'mastered' || t.status === 'learning');
      }).length;
      const coveragePct = s.topics.length > 0 ? (startedTopics / s.topics.length) * 100 : 0;

      // Estimated exam net for AGS subjects
      const effAccuracy = recentAccuracy !== null ? recentAccuracy : (accuracy !== null ? accuracy : 0);
      const netRatio = agg.solved > 0 ? Math.max(0, calcNet(agg.correct, agg.wrong, divisor) / agg.solved) : 0;
      const estimatedExamNet = agg.solved > 0 ? netRatio * (Number(s.examQuestions) || 0) : null;
      if (!s.isOabt && agg.solved > 0) {
        hasAnyAgsData = true;
        projectedAgsNet += estimatedExamNet;
      } else if (!s.isOabt) {
        projectedAgsNet += (Number(s.examQuestions) || 0) * 0.35; // baseline guess if unstarted
      }

      let status = 'unstarted';
      if (agg.solved > 0) {
        if (effAccuracy < 62) status = 'critical';
        else if (effAccuracy < 76) status = 'warning';
        else status = 'good';
      }

      const weightPct = !s.isOabt ? ((Number(s.examQuestions) || 0) / agsExamQuestionsTotal) * 100 : 0;

      const sStat = {
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        color: s.color,
        isOabt: s.isOabt,
        examQuestions: Number(s.examQuestions) || 0,
        weightPct,
        topicCount: s.topics.length,
        startedTopics,
        coveragePct,
        solved: agg.solved,
        correct: agg.correct,
        wrong: agg.wrong,
        blank: agg.blank,
        net,
        accuracy,
        recentAccuracy,
        durationMin: agg.durationMin,
        avgSecPerQ,
        idealSecPerQ,
        paceStatus,
        dominantErrorTag: domErr,
        status,
        estimatedExamNet
      };
      subjectStats.push(sStat);

      // Topics inside subject
      const examWeightFactor = clamp((Number(s.examQuestions) || 5) / 30, 0.25, 1.0);
      s.topics.forEach((t) => {
        totalTopicCount += 1;
        const ta = topicAgg[s.id + '::' + t.id];
        const tAcc = calcAccuracy(ta.correct, ta.solved);
        const tRecentAcc = calcAccuracy(ta.recentCorrect, ta.recentSolved);
        const tNet = calcNet(ta.correct, ta.wrong, divisor);
        const tPace = ta.timedQuestions > 0 ? (ta.durationMin * 60) / ta.timedQuestions : null;
        const tDomErr = Object.keys(ta.errorCounts).sort((a, b) => ta.errorCounts[b] - ta.errorCounts[a])[0] || null;
        const daysSince = ta.lastLogDate ? daysBetweenISO(ta.lastLogDate, today) : null;
        const targetQ = Math.max(10, Number(t.targetQuestions) || 100);
        const progressPct = clamp((ta.solved / targetQ) * 100, 0, 100);
        coveredTopicRatioSum += progressPct;

        const usedAcc = tRecentAcc !== null ? tRecentAcc : tAcc;

        // Calculate 0-100 Urgency / Weakness Score
        let urgency = 0;
        const weightPoints = examWeightFactor * 26 + (t.priority === 'high' ? 8 : 3);
        const confidenceGap = ((5 - (Number(t.confidence) || 3)) / 4) * 12;

        if (ta.solved === 0) {
          urgency = weightPoints + confidenceGap + (t.status === 'needs_review' ? 12 : 18);
        } else {
          const accGap = usedAcc !== null ? clamp((82 - usedAcc) / 45, 0, 1) * 42 : 18;
          const covGap = (1 - progressPct / 100) * 12;
          const staleBonus = daysSince !== null
            ? (daysSince >= 20 ? 18 : daysSince >= 12 ? 12 : daysSince >= 7 ? 6 : 0)
            : 0;
          const reviewBonus = t.status === 'needs_review' ? 10 : t.status === 'mastered' ? -10 : 0;
          urgency = weightPoints + accGap + covGap + staleBonus + confidenceGap + reviewBonus;
        }
        urgency = Math.round(clamp(urgency, 0, 100));

        // Health classification
        let health = 'unstarted';
        if (ta.solved === 0) {
          health = 'unstarted';
        } else if (usedAcc !== null && usedAcc < 62) {
          health = 'critical';
        } else if ((usedAcc !== null && usedAcc < 76) || t.status === 'needs_review') {
          health = 'needs_work';
        } else if (daysSince !== null && daysSince >= 10) {
          health = 'stale';
        } else {
          health = 'strong';
        }

        const prescription = buildTopicPrescription(
          t,
          s,
          { solved: ta.solved, accuracy: usedAcc, paceSec: tPace },
          tDomErr,
          daysSince
        );

        topicStats.push({
          id: t.id,
          name: t.name,
          subjectId: s.id,
          subjectName: s.shortName,
          subjectColor: s.color,
          examQuestions: s.examQuestions,
          status: t.status,
          confidence: Number(t.confidence) || 3,
          priority: t.priority || 'medium',
          category: t.category || 'kavram',
          studyTip: t.studyTip || '',
          notes: t.notes || '',
          targetQuestions: targetQ,
          progressPct,
          solved: ta.solved,
          correct: ta.correct,
          wrong: ta.wrong,
          blank: ta.blank,
          net: tNet,
          accuracy: tAcc,
          recentAccuracy: tRecentAcc,
          durationMin: ta.durationMin,
          paceSec: tPace,
          dominantErrorTag: tDomErr,
          lastStudiedAt: ta.lastLogDate,
          daysSince,
          urgency,
          health,
          prescription
        });
      });
    });

    // Global error profile
    const totalErrorTagHits = Object.values(globalErrorCounts).reduce((a, b) => a + b, 0);
    const errorProfile = window.AGS.Curriculum.ERROR_TAGS.map((tag) => ({
      id: tag.id,
      label: tag.label,
      short: tag.short,
      color: tag.color,
      advice: tag.advice,
      count: globalErrorCounts[tag.id] || 0,
      pct: totalErrorTagHits > 0 ? ((globalErrorCounts[tag.id] || 0) / totalErrorTagHits) * 100 : 0
    })).sort((a, b) => b.count - a.count);

    // Coach Lists
    const sortedByUrgency = topicStats.slice().sort((a, b) => b.urgency - a.urgency);
    const urgentFixes = sortedByUrgency
      .filter((t) => t.health === 'critical' || (t.health === 'needs_work' && t.solved >= 10))
      .slice(0, 5);
    const quickWins = topicStats
      .filter((t) => t.solved >= 10 && t.accuracy !== null && t.accuracy >= 60 && t.accuracy < 80)
      .sort((a, b) => (b.examQuestions * (85 - b.accuracy)) - (a.examQuestions * (85 - a.accuracy)))
      .slice(0, 4);
    const forgettingAlerts = topicStats
      .filter((t) => t.solved > 0 && t.daysSince !== null && t.daysSince >= 10)
      .sort((a, b) => b.daysSince - a.daysSince)
      .slice(0, 4);
    const unstartedHighImpact = topicStats
      .filter((t) => t.solved === 0)
      .sort((a, b) => (b.examQuestions + (b.priority === 'high' ? 8 : 0)) - (a.examQuestions + (a.priority === 'high' ? 8 : 0)))
      .slice(0, 4);
    const strengths = topicStats
      .filter((t) => t.solved >= 15 && t.accuracy !== null && t.accuracy >= 78)
      .sort((a, b) => b.accuracy - a.accuracy)
      .slice(0, 4);

    // Mock exam metrics
    const mockSummary = mockExams.map((m) => {
      const c = m.breakdown.reduce((acc, b) => acc + (Number(b.correct) || 0), 0);
      const w = m.breakdown.reduce((acc, b) => acc + (Number(b.wrong) || 0), 0);
      const bl = m.breakdown.reduce((acc, b) => acc + (Number(b.blank) || 0), 0);
      const net = calcNet(c, w, divisor);
      return Object.assign({}, m, { correct: c, wrong: w, blank: bl, net });
    });
    const agsMocks = mockSummary.filter((m) => m.type === 'AGS');
    const latestMockNet = agsMocks.length ? agsMocks[agsMocks.length - 1].net : null;

    // Composite Estimated Net: blend mock exams (if available) with practice projection
    let estimatedNet = null;
    if (latestMockNet !== null && hasAnyAgsData) {
      estimatedNet = (latestMockNet * 0.65) + (projectedAgsNet * 0.35);
    } else if (latestMockNet !== null) {
      estimatedNet = latestMockNet;
    } else if (hasAnyAgsData) {
      estimatedNet = projectedAgsNet;
    }

    // Overall Accuracy & Readiness Score (0-100)
    const overallAccuracy = calcAccuracy(totalCorrect, totalSolved);
    const avgCoverage = totalTopicCount > 0 ? coveredTopicRatioSum / totalTopicCount : 0;
    const consistencyScore = clamp((streakDays / 14) * 100, 0, 100);
    const mockTarget = Number(state.settings.targetNet) || 65;
    const mockFactor = latestMockNet !== null ? clamp((latestMockNet / mockTarget) * 100, 0, 100) : (overallAccuracy || 0);
    const readinessScore = totalSolved === 0 && mockExams.length === 0
      ? 0
      : Math.round(clamp(
        (overallAccuracy || 0) * 0.42 +
        avgCoverage * 0.23 +
        consistencyScore * 0.15 +
        mockFactor * 0.20,
        0,
        100
      ));

    // Daily trend series (last 14 days)
    const dayLabels = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    const dailySeries = [];
    for (let i = 13; i >= 0; i--) {
      const iso = window.AGS.Store.addDaysISO(today, -i);
      const dObj = new Date(iso.split('-')[0], Number(iso.split('-')[1]) - 1, iso.split('-')[2]);
      const rec = dailyMap[iso] || { solved: 0, correct: 0, wrong: 0, blank: 0, minutes: 0 };
      dailySeries.push({
        date: iso,
        label: dObj.getDate() + ' ' + dayLabels[dObj.getDay()],
        shortLabel: dayLabels[dObj.getDay()],
        solved: rec.solved,
        correct: rec.correct,
        accuracy: calcAccuracy(rec.correct, rec.solved),
        minutes: rec.minutes
      });
    }

    // 12-week activity heatmap (84 days)
    const activityGrid = [];
    const qGoal = Math.max(20, Number(state.settings.dailyQuestionGoal) || 100);
    for (let i = 83; i >= 0; i--) {
      const iso = window.AGS.Store.addDaysISO(today, -i);
      const rec = dailyMap[iso] || { solved: 0, minutes: 0 };
      let level = 0;
      if (rec.solved > 0 || rec.minutes > 0) {
        const ratio = rec.solved / qGoal;
        if (ratio >= 1.0) level = 4;
        else if (ratio >= 0.65) level = 3;
        else if (ratio >= 0.30) level = 2;
        else level = 1;
      }
      activityGrid.push({
        date: iso,
        solved: rec.solved,
        minutes: rec.minutes,
        level
      });
    }

    const daysToExam = daysBetweenISO(today, state.settings.examDate);
    const avgSecPerQuestion = totalTimedQ > 0 ? (totalTimedMin * 60) / totalTimedQ : null;

    return {
      kpis: {
        totalSolved,
        totalCorrect,
        totalWrong,
        totalBlank,
        todaySolved,
        weekSolved,
        overallAccuracy,
        overallNet: calcNet(totalCorrect, totalWrong, divisor),
        estimatedNet,
        latestMockNet,
        readinessScore,
        streakDays,
        daysToExam: daysToExam !== null ? Math.max(0, daysToExam) : null,
        avgSecPerQuestion,
        totalStudyMinutes: Math.max(totalLogMinutes, totalSessionMinutes)
      },
      subjectStats,
      topicStats,
      errorProfile,
      totalErrorTagHits,
      urgentFixes,
      quickWins,
      forgettingAlerts,
      unstartedHighImpact,
      strengths,
      mockSummary,
      dailySeries,
      activityGrid
    };
  }

  window.AGS.Analyzer = {
    calcNet,
    calcAccuracy,
    daysBetweenISO,
    analyze
  };
})();

