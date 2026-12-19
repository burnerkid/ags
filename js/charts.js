(function () {
  window.AGS = window.AGS || {};

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderRingGauge(value, max, label, sublabel, color, size) {
    const s = size || 120;
    const stroke = Math.max(8, Math.round(s * 0.09));
    const r = (s - stroke) / 2;
    const c = 2 * Math.PI * r;
    const safeMax = max > 0 ? max : 100;
    const pct = Math.max(0, Math.min(1, (Number(value) || 0) / safeMax));
    const dashOffset = c * (1 - pct);
    const col = color || 'var(--accent)';

    return (
      '<div class="ring-gauge" style="width:' + s + 'px;height:' + s + 'px">' +
      '<svg viewBox="0 0 ' + s + ' ' + s + '" width="' + s + '" height="' + s + '">' +
      '<circle cx="' + (s / 2) + '" cy="' + (s / 2) + '" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="' + stroke + '"/>' +
      '<circle cx="' + (s / 2) + '" cy="' + (s / 2) + '" r="' + r + '" fill="none" stroke="' + esc(col) + '" stroke-width="' + stroke + '"' +
      ' stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + dashOffset.toFixed(1) + '"' +
      ' transform="rotate(-90 ' + (s / 2) + ' ' + (s / 2) + ')"/>' +
      '</svg>' +
      '<div class="ring-gauge-center">' +
      '<div class="ring-val">' + esc(label) + '</div>' +
      (sublabel ? '<div class="ring-sub">' + esc(sublabel) + '</div>' : '') +
      '</div></div>'
    );
  }

  function renderSubjectBars(subjectStats) {
    if (!subjectStats || !subjectStats.length) {
      return '<div class="empty-inline">Ders verisi bulunamadı.</div>';
    }
    return '<div class="subject-bars">' + subjectStats.map((s) => {
      const acc = s.accuracy !== null ? Math.round(s.accuracy) : 0;
      const hasData = s.solved > 0;
      const barCol = !hasData ? 'var(--surface-3)' : (acc < 62 ? 'var(--danger)' : (acc < 76 ? 'var(--warning)' : s.color));
      return (
        '<button type="button" class="sbar-row" data-action="open-subject" data-subject-id="' + esc(s.id) + '">' +
        '<div class="sbar-top">' +
        '<span class="sbar-name"><span class="dot" style="background:' + esc(s.color) + '"></span>' + esc(s.shortName) +
        ' <span class="pill-mini">' + esc(s.examQuestions) + ' soru</span></span>' +
        '<span class="sbar-metrics tabular">' +
        (hasData
          ? '<strong>%' + acc + '</strong> <span class="muted">(' + s.solved + ' ç.)</span>'
          : '<span class="muted">Başlanmadı</span>') +
        '</span></div>' +
        '<div class="sbar-track">' +
        '<div class="sbar-target-line" style="left:80%" title="Hedef %80"></div>' +
        '<div class="sbar-fill" style="width:' + (hasData ? Math.max(4, acc) : 0) + '%;background:' + barCol + '"></div>' +
        '</div></button>'
      );
    }).join('') + '</div>';
  }

  function renderTrendChart(dailySeries) {
    if (!dailySeries || !dailySeries.length) {
      return '<div class="empty-inline">Henüz günlük veri yok.</div>';
    }
    const w = 640;
    const h = 210;
    const padL = 36;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;
    const maxSolved = Math.max(40, ...dailySeries.map((d) => d.solved));
    const stepX = innerW / dailySeries.length;
    const barW = Math.max(10, Math.min(28, stepX * 0.56));

    // Gridlines
    const yTicks = [0, 0.5, 1];
    let svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet">';
    yTicks.forEach((t) => {
      const y = padT + innerH * (1 - t);
      const val = Math.round(maxSolved * t);
      svg += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="' + (t === 0 ? '' : '4 4') + '"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--text-muted)">' + val + '</text>';
    });

    // Bars
    const linePts = [];
    dailySeries.forEach((d, i) => {
      const cx = padL + stepX * i + stepX / 2;
      const barH = (d.solved / maxSolved) * innerH;
      const y = padT + innerH - barH;
      const isToday = i === dailySeries.length - 1;
      const fill = d.solved === 0 ? 'var(--surface-3)' : (isToday ? 'var(--accent)' : 'var(--accent-soft-strong)');
      svg += '<g>';
      svg += '<title>' + esc(d.label) + ': ' + d.solved + ' soru' + (d.accuracy !== null ? ' (%' + Math.round(d.accuracy) + ' doğru)' : '') + '</title>';
      svg += '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + Math.min(y, padT + innerH - 3).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(3, barH).toFixed(1) + '" rx="6" fill="' + fill + '"/>';
      if (d.solved > 0) {
        svg += '<text x="' + cx.toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-secondary)">' + d.solved + '</text>';
      }
      if (i % 2 === 0 || isToday) {
        svg += '<text x="' + cx.toFixed(1) + '" y="' + (h - 10) + '" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">' + esc(d.label.split(' ')[0] + ' ' + d.shortLabel) + '</text>';
      }
      svg += '</g>';

      if (d.accuracy !== null && d.solved > 0) {
        const ay = padT + innerH * (1 - Math.max(0, Math.min(100, d.accuracy)) / 100);
        linePts.push({ x: cx, y: ay, acc: Math.round(d.accuracy) });
      }
    });

    if (linePts.length >= 2) {
      const dStr = linePts.map((p, idx) => (idx === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
      svg += '<path d="' + dStr + '" fill="none" stroke="var(--success)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>';
    }
    linePts.forEach((p) => {
      svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.5" fill="var(--card)" stroke="var(--success)" stroke-width="2"><title>Doğruluk: %' + p.acc + '</title></circle>';
    });

    svg += '</svg>';
    return svg;
  }

  function renderMockTrendChart(mockSummary, targetNet) {
    const ags = (mockSummary || []).filter((m) => m.type === 'AGS');
    if (!ags.length) {
      return '<div class="empty-inline">Henüz AGS denemesi kaydedilmedi. İlk denemeni ekleyerek net gelişim grafiğini açabilirsin.</div>';
    }
    const w = 640;
    const h = 220;
    const padL = 40;
    const padR = 24;
    const padT = 24;
    const padB = 38;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;
    const maxVal = Math.max(80, Number(targetNet) || 65, ...ags.map((m) => m.net + 6));
    const minVal = Math.max(0, Math.min(...ags.map((m) => m.net)) - 8);
    const span = Math.max(10, maxVal - minVal);

    const toY = (v) => padT + innerH * (1 - (v - minVal) / span);
    const toX = (i) => ags.length === 1 ? padL + innerW / 2 : padL + (innerW / (ags.length - 1)) * i;

    let svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet">';
    [0, 0.5, 1].forEach((t) => {
      const val = minVal + span * t;
      const y = toY(val);
      svg += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="' + (t === 0 ? '' : '4 4') + '"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--text-muted)">' + Math.round(val) + '</text>';
    });

    // Target line
    const ty = toY(Number(targetNet) || 65);
    if (ty >= padT - 4 && ty <= padT + innerH + 4) {
      svg += '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + ty.toFixed(1) + '" stroke="var(--success)" stroke-width="1.8" stroke-dasharray="6 4"/>';
      svg += '<text x="' + (w - padR) + '" y="' + (ty - 5).toFixed(1) + '" text-anchor="end" font-size="11" font-weight="600" fill="var(--success)">Hedef ' + esc(targetNet) + ' net</text>';
    }

    // Area + Line
    if (ags.length >= 2) {
      const pts = ags.map((m, i) => toX(i).toFixed(1) + ',' + toY(m.net).toFixed(1));
      const areaD = 'M' + toX(0).toFixed(1) + ',' + (padT + innerH).toFixed(1) + ' L' + pts.join(' L') + ' L' + toX(ags.length - 1).toFixed(1) + ',' + (padT + innerH).toFixed(1) + ' Z';
      svg += '<path d="' + areaD + '" fill="var(--accent)" opacity="0.12"/>';
      svg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    }

    ags.forEach((m, i) => {
      const cx = toX(i);
      const cy = toY(m.net);
      const shortDate = m.date.slice(8, 10) + '.' + m.date.slice(5, 7);
      svg += '<g>';
      svg += '<title>' + esc(m.title) + ': ' + m.net.toFixed(2) + ' net</title>';
      svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6" fill="var(--card)" stroke="var(--accent)" stroke-width="3"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (cy - 12).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">' + m.net.toFixed(1).replace('.', ',') + '</text>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (h - 12) + '" text-anchor="middle" font-size="11" fill="var(--text-muted)">' + esc(shortDate) + '</text>';
      svg += '</g>';
    });
    svg += '</svg>';
    return svg;
  }

  function renderDonutChart(segments, centerLabel, centerSub) {
    const active = (segments || []).filter((s) => s.value > 0);
    const total = active.reduce((a, s) => a + s.value, 0);
    const size = 156;
    const stroke = 20;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;

    if (total <= 0) {
      return (
        '<div class="donut-empty">' +
        renderRingGauge(0, 100, '—', 'Veri yok', 'var(--surface-3)', 140) +
        '</div>'
      );
    }

    let offset = 0;
    let arcs = '';
    active.forEach((s) => {
      const len = (s.value / total) * c;
      arcs += '<circle cx="' + (size / 2) + '" cy="' + (size / 2) + '" r="' + r + '" fill="none"' +
        ' stroke="' + esc(s.color) + '" stroke-width="' + stroke + '"' +
        ' stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '"' +
        ' stroke-dashoffset="' + (-offset).toFixed(2) + '"' +
        ' transform="rotate(-90 ' + (size / 2) + ' ' + (size / 2) + ')">' +
        '<title>' + esc(s.label) + ': ' + s.value + ' (%' + Math.round((s.value / total) * 100) + ')</title></circle>';
      offset += len;
    });

    const legend = active.map((s) => (
      '<div class="donut-legend-item">' +
      '<span class="dot" style="background:' + esc(s.color) + '"></span>' +
      '<span class="dl-name">' + esc(s.label) + '</span>' +
      '<span class="dl-val tabular">%' + Math.round((s.value / total) * 100) + ' <small>(' + s.value + ')</small></span>' +
      '</div>'
    )).join('');

    return (
      '<div class="donut-wrap">' +
      '<div class="donut-svg-box" style="width:' + size + 'px;height:' + size + 'px">' +
      '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
      '<circle cx="' + (size / 2) + '" cy="' + (size / 2) + '" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="' + stroke + '"/>' +
      arcs +
      '</svg>' +
      '<div class="ring-gauge-center">' +
      '<div class="ring-val" style="font-size:1.15rem">' + esc(centerLabel) + '</div>' +
      (centerSub ? '<div class="ring-sub">' + esc(centerSub) + '</div>' : '') +
      '</div></div>' +
      '<div class="donut-legend">' + legend + '</div></div>'
    );
  }

  function renderActivityHeatmap(activityGrid) {
    if (!activityGrid || !activityGrid.length) return '';
    return (
      '<div class="heatmap-grid">' +
      activityGrid.map((cell) => {
        const title = cell.date + ' — ' + cell.solved + ' soru' + (cell.minutes ? ', ' + cell.minutes + ' dk' : '');
        return '<div class="hm-cell hm-l' + cell.level + '" title="' + esc(title) + '"></div>';
      }).join('') +
      '</div>' +
      '<div class="hm-legend"><span>Az</span><span class="hm-cell hm-l0"></span><span class="hm-cell hm-l1"></span><span class="hm-cell hm-l2"></span><span class="hm-cell hm-l3"></span><span class="hm-cell hm-l4"></span><span>Hedef+</span></div>'
    );
  }

  window.AGS.Charts = {
    renderRingGauge,
    renderSubjectBars,
    renderTrendChart,
    renderMockTrendChart,
    renderDonutChart,
    renderActivityHeatmap
  };
})();

