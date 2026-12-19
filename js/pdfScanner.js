(function () {
  window.AGS = window.AGS || {};

  const PDFJS_SOURCES = [
    {
      lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
      worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
    },
    {
      lib: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
      worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'
    }
  ];

  const CHECK_CHARS = /[\u2713\u2714\u2611\u2705]/g;
  const CROSS_CHARS = /[\u2717\u2718\u2715\u2716\u274C\u274E]/g;

  let loadPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve(true);
      s.onerror = () => {
        s.remove();
        reject(new Error('Script load failed: ' + src));
      };
      document.head.appendChild(s);
    });
  }

  function ensurePdfJs() {
    if (window.pdfjsLib && typeof window.pdfjsLib.getDocument === 'function') {
      return Promise.resolve(window.pdfjsLib);
    }
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
      for (let i = 0; i < PDFJS_SOURCES.length; i++) {
        const entry = PDFJS_SOURCES[i];
        try {
          await loadScript(entry.lib);
          if (window.pdfjsLib && typeof window.pdfjsLib.getDocument === 'function') {
            try {
              window.pdfjsLib.GlobalWorkerOptions.workerSrc = entry.worker;
            } catch (e) {}
            return window.pdfjsLib;
          }
        } catch (err) {
          // try next CDN
        }
      }
      loadPromise = null;
      return null;
    })();

    return loadPromise;
  }

  function makeMarkId(page, idx) {
    return 'm_' + page + '_' + idx + '_' + Math.random().toString(36).slice(2, 6);
  }

  function classifyRgbColor(rgb) {
    if (!rgb || rgb.length < 3) return null;
    // Normalize 0..1 or 0..255
    const scale = (rgb[0] <= 1 && rgb[1] <= 1 && rgb[2] <= 1) ? 255 : 1;
    const r = rgb[0] * scale;
    const g = rgb[1] * scale;
    const b = rgb[2] * scale;
    if (g > r + 35 && g > b + 20 && g > 85) return 'correct';
    if (r > g + 45 && r > b + 35 && r > 105) return 'wrong';
    return null;
  }

  function segmentsIntersect(p1, p2, p3, p4) {
    function cross(a, b, c) {
      return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    }
    const d1 = cross(p3, p4, p1);
    const d2 = cross(p3, p4, p2);
    const d3 = cross(p1, p2, p3);
    const d4 = cross(p1, p2, p4);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  function classifyInkStrokes(inkList, rgb) {
    const byColor = classifyRgbColor(rgb);
    if (byColor) return byColor;
    if (!Array.isArray(inkList) || !inkList.length) return null;

    // Normalize flat [x0,y0,x1,y1,...] arrays into point arrays
    const strokes = inkList.map((raw) => {
      if (!Array.isArray(raw)) return [];
      if (raw.length && typeof raw[0] === 'number') {
        const pts = [];
        for (let i = 0; i + 1 < raw.length; i += 2) {
          pts.push({ x: raw[i], y: raw[i + 1] });
        }
        return pts;
      }
      return raw.filter((pt) => pt && typeof pt.x === 'number' && typeof pt.y === 'number');
    }).filter((st) => st.length >= 2);

    if (!strokes.length) return null;

    // Two strokes crossing diagonally -> X (wrong)
    if (strokes.length === 2) {
      const a0 = strokes[0][0], a1 = strokes[0][strokes[0].length - 1];
      const b0 = strokes[1][0], b1 = strokes[1][strokes[1].length - 1];
      if (segmentsIntersect(a0, a1, b0, b1)) return 'wrong';
    }

    // Single V-shaped checkmark stroke (goes down then up further)
    if (strokes.length === 1 && strokes[0].length >= 3) {
      const pts = strokes[0];
      let minYIdx = 0;
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].y < pts[minYIdx].y) minYIdx = i;
      }
      // PDF y-axis increases upward: check dips to minY then rises higher on right
      const start = pts[0];
      const end = pts[pts.length - 1];
      const dip = pts[minYIdx];
      if (minYIdx > 0 && minYIdx < pts.length - 1 && dip.y < start.y && end.y > start.y && end.x > start.x) {
        return 'correct';
      }
    }

    return null;
  }

  function deduplicateMarks(marks) {
    const kept = [];
    const ordered = marks.slice().sort((a, b) => {
      const rank = { annotation: 3, text: 2, canvas: 1 };
      return (rank[b.origin] || 0) - (rank[a.origin] || 0);
    });
    ordered.forEach((m) => {
      const dup = kept.some((k) => {
        if (k.page !== m.page) return false;
        const dx = Math.abs((k.x + k.w / 2) - (m.x + m.w / 2));
        const dy = Math.abs((k.y + k.h / 2) - (m.y + m.h / 2));
        return Math.sqrt(dx * dx + dy * dy) < 0.036;
      });
      if (!dup) kept.push(m);
    });
    return kept.sort((a, b) => (a.page - b.page) || (a.y - b.y) || (a.x - b.x));
  }

  function scanPdfRawBytes(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    let text = '';
    const maxLen = Math.min(bytes.length, 4 * 1024 * 1024);
    for (let i = 0; i < maxLen; i++) {
      text += String.fromCharCode(bytes[i]);
    }

    const marks = [];
    let idx = 0;

    // Count UTF-16BE hex encoded check/cross symbols in raw PDF strings
    const hexChecks = text.match(/FEFF(?:2713|2714|2611)/gi) || [];
    hexChecks.forEach(() => {
      marks.push({ id: makeMarkId(1, idx++), page: 1, type: 'correct', x: 0.1, y: 0.1 + idx * 0.04, w: 0.04, h: 0.04, origin: 'text' });
    });
    const hexCross = text.match(/FEFF(?:2717|2718|2715|2716)/gi) || [];
    hexCross.forEach(() => {
      marks.push({ id: makeMarkId(1, idx++), page: 1, type: 'wrong', x: 0.15, y: 0.1 + idx * 0.04, w: 0.04, h: 0.04, origin: 'text' });
    });

    // Check literal UTF-8 bytes for ✓ (E2 9C 93), ✔ (E2 9C 94), ✗ (E2 9C 97), ✘ (E2 9C 98), ✕ (E2 9C 95)
    for (let i = 0; i + 2 < maxLen; i++) {
      if (bytes[i] === 0xE2 && bytes[i + 1] === 0x9C) {
        if (bytes[i + 2] === 0x93 || bytes[i + 2] === 0x94) {
          marks.push({ id: makeMarkId(1, idx++), page: 1, type: 'correct', x: 0.08, y: Math.min(0.9, 0.08 + idx * 0.03), w: 0.04, h: 0.04, origin: 'text' });
        } else if (bytes[i + 2] === 0x97 || bytes[i + 2] === 0x98 || bytes[i + 2] === 0x95 || bytes[i + 2] === 0x96) {
          marks.push({ id: makeMarkId(1, idx++), page: 1, type: 'wrong', x: 0.12, y: Math.min(0.9, 0.08 + idx * 0.03), w: 0.04, h: 0.04, origin: 'text' });
        }
      }
    }

    // Parse uncompressed /Subtype /Ink dictionaries with /C [r g b]
    const inkBlocks = text.match(/\/Subtype\s*\/Ink[\s\S]{0,1200}?>>/g) || [];
    inkBlocks.forEach((blk) => {
      const cMatch = blk.match(/\/C\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/);
      const rgb = cMatch ? [Number(cMatch[1]), Number(cMatch[2]), Number(cMatch[3])] : null;
      const cls = classifyRgbColor(rgb);
      if (cls) {
        marks.push({ id: makeMarkId(1, idx++), page: 1, type: cls, x: 0.1, y: Math.min(0.9, 0.1 + idx * 0.03), w: 0.04, h: 0.04, origin: 'annotation' });
      }
    });

    const pageMatches = text.match(/\/Type\s*\/Page\b(?!s)/g) || [];
    return {
      engineUsed: 'offline-raw',
      pageCount: Math.max(1, pageMatches.length),
      scannedPages: Math.max(1, pageMatches.length),
      estimatedQuestionCount: 0,
      marks,
      pages: [],
      offlineNotice: 'İnternet bağlantısı veya PDF.js önbelleği bulunamadığı için sadece PDF içindeki metin/vektör işaretleri tarandı. GoodNotes / renkli kalem taraması için 1 kez çevrimiçi tarama yapman yeterli.'
    };
  }

  function detectColorClusters(imageData, width, height, pageNum, sensitivity, mode) {
    const data = imageData.data;
    const step = 2;
    const sw = Math.floor(width / step);
    const sh = Math.floor(height / step);
    const total = sw * sh;
    // 0 = none, 1 = green (correct), 2 = red (wrong)
    const grid = new Uint8Array(total);

    const sensMap = {
      low: { greenGap: 52, greenBGap: 30, redGap: 68, redBGap: 45, minPx: 14, minDim: 7 },
      medium: { greenGap: 36, greenBGap: 20, redGap: 50, redBGap: 32, minPx: 9, minDim: 5 },
      high: { greenGap: 24, greenBGap: 14, redGap: 36, redBGap: 22, minPx: 6, minDim: 4 }
    };
    const cfg = sensMap[sensitivity] || sensMap.medium;

    for (let gy = 0; gy < sh; gy++) {
      const py = gy * step;
      for (let gx = 0; gx < sw; gx++) {
        const px = gx * step;
        const off = (py * width + px) * 4;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC - minC;
        if (sat < 32 || maxC < 75) continue;

        if (g > r + cfg.greenGap && g > b + cfg.greenBGap && g > 85) {
          grid[gy * sw + gx] = 1;
        } else if (r > g + cfg.redGap && r > b + cfg.redBGap && r > 105) {
          grid[gy * sw + gx] = 2;
        }
      }
    }

    const visited = new Uint8Array(total);
    const rawBoxes = [];
    const queue = [];

    for (let i = 0; i < total; i++) {
      const kind = grid[i];
      if (!kind || visited[i]) continue;
      visited[i] = 1;
      queue.length = 0;
      queue.push(i);
      let head = 0;
      let count = 0;
      let minX = sw, maxX = 0, minY = sh, maxY = 0;

      while (head < queue.length) {
        const cur = queue[head++];
        const cx = cur % sw;
        const cy = (cur - cx) / sw;
        count += 1;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [cur - 1, cur + 1, cur - sw, cur + sw];
        for (let n = 0; n < 4; n++) {
          const ni = neighbors[n];
          if (ni < 0 || ni >= total || visited[ni]) continue;
          const nx = ni % sw;
          if (Math.abs(nx - cx) > 1) continue;
          if (grid[ni] === kind) {
            visited[ni] = 1;
            queue.push(ni);
          }
        }
      }

      if (count >= 3) {
        rawBoxes.push({ kind, count, minX, maxX, minY, maxY });
      }
    }

    // Merge nearby fragments of the same color (e.g., two strokes of X)
    const mergeGap = 7;
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = 0; i < rawBoxes.length; i++) {
        for (let j = i + 1; j < rawBoxes.length; j++) {
          const a = rawBoxes[i];
          const b = rawBoxes[j];
          if (a.kind !== b.kind) continue;
          const overlapX = a.minX - mergeGap <= b.maxX && a.maxX + mergeGap >= b.minX;
          const overlapY = a.minY - mergeGap <= b.maxY && a.maxY + mergeGap >= b.minY;
          if (overlapX && overlapY) {
            a.minX = Math.min(a.minX, b.minX);
            a.maxX = Math.max(a.maxX, b.maxX);
            a.minY = Math.min(a.minY, b.minY);
            a.maxY = Math.max(a.maxY, b.maxY);
            a.count += b.count;
            rawBoxes.splice(j, 1);
            merged = true;
            break;
          }
        }
        if (merged) break;
      }
    }

    const marks = [];
    rawBoxes.forEach((box, idx) => {
      const bw = box.maxX - box.minX + 1;
      const bh = box.maxY - box.minY + 1;
      const area = bw * bh;
      const density = area > 0 ? box.count / area : 0;
      const ratio = Math.max(bw / bh, bh / bw);

      // Filter out specks, giant solid banners, long underlines
      if (box.count < cfg.minPx) return;
      if (bw < cfg.minDim || bh < cfg.minDim) return;
      if (bw > sw * 0.28 || bh > sh * 0.24) return;
      if (ratio > 4.5) return;
      if (density < 0.04 || density > 0.58) return;

      marks.push({
        id: makeMarkId(pageNum, idx),
        page: pageNum,
        type: box.kind === 1 ? 'correct' : 'wrong',
        x: box.minX / sw,
        y: box.minY / sh,
        w: Math.max(0.024, bw / sw),
        h: Math.max(0.024, bh / sh),
        origin: 'canvas'
      });
    });

    return marks;
  }

  function detectMonoMarginMarks(imageData, width, height, pageNum, sensitivity) {
    const data = imageData.data;
    const step = 2;
    const sw = Math.floor(width / step);
    const sh = Math.floor(height / step);
    const total = sw * sh;
    const grid = new Uint8Array(total);
    const minPx = sensitivity === 'low' ? 18 : sensitivity === 'high' ? 9 : 13;

    // Scan only left/right margins where students typically mark ✓ / X
    const leftLim = Math.floor(sw * 0.20);
    const rightLim = Math.floor(sw * 0.80);

    for (let gy = 0; gy < sh; gy++) {
      const py = gy * step;
      for (let gx = 0; gx < sw; gx++) {
        if (gx > leftLim && gx < rightLim) continue;
        const px = gx * step;
        const off = (py * width + px) * 4;
        const lum = 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
        if (lum < 115) grid[gy * sw + gx] = 1;
      }
    }

    const visited = new Uint8Array(total);
    const marks = [];
    const queue = [];

    for (let i = 0; i < total; i++) {
      if (!grid[i] || visited[i]) continue;
      visited[i] = 1;
      queue.length = 0;
      queue.push(i);
      let head = 0, count = 0;
      let minX = sw, maxX = 0, minY = sh, maxY = 0;

      while (head < queue.length) {
        const cur = queue[head++];
        const cx = cur % sw;
        const cy = (cur - cx) / sw;
        count++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [cur - 1, cur + 1, cur - sw, cur + sw];
        for (let n = 0; n < 4; n++) {
          const ni = neighbors[n];
          if (ni < 0 || ni >= total || visited[ni]) continue;
          const nx = ni % sw;
          if (Math.abs(nx - cx) > 1) continue;
          if (grid[ni]) {
            visited[ni] = 1;
            queue.push(ni);
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const area = bw * bh;
      const density = area > 0 ? count / area : 0;
      const ratio = Math.max(bw / bh, bh / bw);

      if (count < minPx || bw < 7 || bh < 7 || bw > sw * 0.12 || bh > sh * 0.10 || ratio > 2.6 || density < 0.08 || density > 0.45) {
        continue;
      }

      // Simple quadrant heuristic: X fills both upper corners fairly evenly; ✓ concentrates lower-left/mid & upper-right
      let tl = 0, tr = 0, bl = 0, br = 0;
      const mx = (minX + maxX) / 2;
      const my = (minY + maxY) / 2;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!grid[y * sw + x]) continue;
          if (y <= my && x <= mx) tl++;
          else if (y <= my && x > mx) tr++;
          else if (y > my && x <= mx) bl++;
          else br++;
        }
      }
      const isCross = tl >= Math.max(2, count * 0.16) && br >= Math.max(2, count * 0.16) && tr >= Math.max(2, count * 0.14);
      marks.push({
        id: makeMarkId(pageNum, marks.length),
        page: pageNum,
        type: isCross ? 'wrong' : 'correct',
        x: minX / sw,
        y: minY / sh,
        w: Math.max(0.026, bw / sw),
        h: Math.max(0.026, bh / sh),
        origin: 'canvas'
      });
    }

    return marks;
  }

  async function scanPdfFile(file, opts, onProgress) {
    const o = opts || {};
    const mode = o.mode || 'auto'; // 'auto' | 'color' | 'mono'
    const sensitivity = o.sensitivity || 'medium';
    const maxPages = Math.min(40, Math.max(1, Number(o.maxPages) || 30));

    const arrayBuffer = await file.arrayBuffer();
    const pdfjsLib = await ensurePdfJs();

    if (!pdfjsLib) {
      return scanPdfRawBytes(arrayBuffer);
    }

    const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = doc.numPages;
    const pagesToScan = Math.min(totalPages, maxPages);

    const allMarks = [];
    const pagesOut = [];
    const seenQNums = new Set();

    for (let pageNum = 1; pageNum <= pagesToScan; pageNum++) {
      if (typeof onProgress === 'function') {
        onProgress({ page: pageNum, total: pagesToScan });
      }
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.35 });
      const baseVp = page.getViewport({ scale: 1.0 });
      const pageMarks = [];

      // Layer 1: Text content (Unicode check/cross + question number estimator)
      try {
        const textContent = await page.getTextContent();
        (textContent.items || []).forEach((item, i) => {
          const str = String(item.str || '');
          if (!str) return;
          const qMatches = str.match(/(?:^|\s)(\d{1,2})\s*[.)]/g);
          if (qMatches) {
            qMatches.forEach((tok) => {
              const n = parseInt(tok, 10);
              if (n >= 1 && n <= 120) seenQNums.add(n);
            });
          }
          const tx = item.transform ? item.transform[4] : 0;
          const ty = item.transform ? item.transform[5] : 0;
          const nx = Math.max(0, Math.min(0.95, tx / baseVp.width));
          const ny = Math.max(0, Math.min(0.95, 1 - ty / baseVp.height));

          if (CHECK_CHARS.test(str)) {
            const hits = str.match(CHECK_CHARS) || [];
            hits.forEach((_, hIdx) => {
              pageMarks.push({ id: makeMarkId(pageNum, i * 10 + hIdx), page: pageNum, type: 'correct', x: nx, y: ny, w: 0.032, h: 0.028, origin: 'text' });
            });
          }
          CHECK_CHARS.lastIndex = 0;

          if (CROSS_CHARS.test(str)) {
            const hits = str.match(CROSS_CHARS) || [];
            hits.forEach((_, hIdx) => {
              pageMarks.push({ id: makeMarkId(pageNum, i * 10 + hIdx + 5), page: pageNum, type: 'wrong', x: nx, y: ny, w: 0.032, h: 0.028, origin: 'text' });
            });
          }
          CROSS_CHARS.lastIndex = 0;
        });
      } catch (e) {}

      // Layer 2: PDF Annotations (iPad Markup / Apple Pencil / Ink / Stamp)
      if (mode !== 'color') {
        try {
          const annots = await page.getAnnotations({ intent: 'display' });
          (annots || []).forEach((a, i) => {
            const rect = Array.isArray(a.rect) && a.rect.length === 4 ? a.rect : [0, 0, 20, 20];
            const minX = Math.min(rect[0], rect[2]);
            const maxX = Math.max(rect[0], rect[2]);
            const minY = Math.min(rect[1], rect[3]);
            const maxY = Math.max(rect[1], rect[3]);
            const nx = Math.max(0, Math.min(0.96, minX / baseVp.width));
            const ny = Math.max(0, Math.min(0.96, 1 - maxY / baseVp.height));
            const nw = Math.max(0.028, (maxX - minX) / baseVp.width);
            const nh = Math.max(0.026, (maxY - minY) / baseVp.height);

            const contentStr = String(a.contents || a.title || a.fieldValue || '').toUpperCase();
            let detected = null;
            if (/[\u2713\u2714\u2611\u2705]|DOĞRU|DOGRU|TRUE|CORRECT/.test(contentStr)) {
              detected = 'correct';
            } else if (/[\u2717\u2718\u2715\u2716\u274C\u274E]|YANLIŞ|YANLIS|FALSE|WRONG/.test(contentStr)) {
              detected = 'wrong';
            } else if (a.subtype === 'Ink' || a.inkLists || a.inkList) {
              detected = classifyInkStrokes(a.inkLists || a.inkList, a.color);
            }

            if (detected) {
              pageMarks.push({ id: makeMarkId(pageNum, 500 + i), page: pageNum, type: detected, x: nx, y: ny, w: nw, h: nh, origin: 'annotation' });
            }
          });
        } catch (e) {}
      }

      // Layer 3: Canvas Pixel / Shape Analysis + Thumbnail Proof
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let canvasMarks = [];
      if (mode === 'mono') {
        canvasMarks = detectMonoMarginMarks(imgData, canvas.width, canvas.height, pageNum, sensitivity);
      } else {
        canvasMarks = detectColorClusters(imgData, canvas.width, canvas.height, pageNum, sensitivity, mode);
      }

      const mergedPage = deduplicateMarks(pageMarks.concat(canvasMarks));
      mergedPage.forEach((m) => allMarks.push(m));

      // Keep compact thumbnail for pages with marks (or first 4 pages)
      if (mergedPage.length > 0 || pageNum <= 4) {
        const thumbMaxW = 420;
        const tScale = Math.min(1, thumbMaxW / canvas.width);
        const tCanvas = document.createElement('canvas');
        tCanvas.width = Math.max(1, Math.round(canvas.width * tScale));
        tCanvas.height = Math.max(1, Math.round(canvas.height * tScale));
        const tCtx = tCanvas.getContext('2d');
        tCtx.drawImage(canvas, 0, 0, tCanvas.width, tCanvas.height);
        pagesOut.push({
          pageNum,
          thumbUrl: tCanvas.toDataURL('image/jpeg', 0.66)
        });
        tCanvas.width = 0;
        tCanvas.height = 0;
      }

      // Release memory immediately (crucial on iPad Safari)
      canvas.width = 0;
      canvas.height = 0;
    }

    const estQ = seenQNums.size >= 5 ? Math.max(...Array.from(seenQNums)) : 0;
    return {
      engineUsed: 'pdfjs',
      pageCount: totalPages,
      scannedPages: pagesToScan,
      estimatedQuestionCount: estQ <= 120 ? estQ : 0,
      marks: allMarks,
      pages: pagesOut,
      offlineNotice: ''
    };
  }

  function summarize(scanResult, totalQuestions, penaltyDivisor, manualAdj) {
    const marks = scanResult && Array.isArray(scanResult.marks) ? scanResult.marks : [];
    const adjC = (manualAdj && Number(manualAdj.correct)) || 0;
    const adjW = (manualAdj && Number(manualAdj.wrong)) || 0;
    const rawC = marks.filter((m) => m.type === 'correct').length;
    const rawW = marks.filter((m) => m.type === 'wrong').length;
    const ignored = marks.filter((m) => m.type === 'ignored').length;
    const correct = Math.max(0, rawC + adjC);
    const wrong = Math.max(0, rawW + adjW);
    const effectiveTotal = Math.max(Number(totalQuestions) || 0, correct + wrong);
    const blank = Math.max(0, effectiveTotal - correct - wrong);
    const net = window.AGS.Analyzer
      ? window.AGS.Analyzer.calcNet(correct, wrong, penaltyDivisor)
      : correct - (penaltyDivisor > 0 ? wrong / penaltyDivisor : 0);
    const acc = effectiveTotal > 0 ? (correct / effectiveTotal) * 100 : 0;
    return { rawC, rawW, ignored, correct, wrong, blank, total: effectiveTotal, net, acc };
  }

  // ========= PDF -> SORU BANKASI OTOMATİK ÇIKARICI (2 SÜTUN + CEVAP ANAHTARI + KONU TAHMİNİ) =========

  const TOPIC_KEYWORDS = [
    { s: 'egitim', t: 'eb-temeller', kw: ['daimicilik', 'esasicilik', 'ilerlemecilik', 'yeniden kurmacılık', 'pragmatizm', 'idealizm', 'realizm', 'eğitim felsefesi', 'toplumsal temel', 'natüralizm'] },
    { s: 'egitim', t: 'eb-gelisim', kw: ['piaget', 'vygotsky', 'erikson', 'kohlberg', 'korunum', 'nesne sürekliliği', 'benmerkezci', 'yakınsak gelişim', 'özümleme', 'uyma', 'olgunlaşma', 'bilişsel gelişim', 'ahlak gelişim'] },
    { s: 'egitim', t: 'eb-ogrenme', kw: ['pekiştirme', 'koşullanma', 'klasik koşullanma', 'edimsel', 'sönme', 'kendiliğinden geri gelme', 'gölgeleme', 'ayırt etme', 'genelleme', 'thorndike', 'skinner', 'pavlov', 'bandura', 'sosyal öğrenme', 'bilgiyi işleme'] },
    { s: 'egitim', t: 'eb-oyt', kw: ['altı şapka', 'istasyon tekniği', 'balık kılçığı', 'beyin fırtınası', 'örnek olay', 'konuşma halkası', 'akvaryum', 'köşeleme', 'rulman', 'görüş geliştirme', 'mikro öğretim', 'jigsaw', 'ishikawa', 'öğretim yöntem'] },
    { s: 'egitim', t: 'eb-olcme', kw: ['geçerlik', 'güvenirlik', 'kullanışlılık', 'standart sapma', 'varyans', 'aritmetik ortalama', 'medyan', 'mod', 'ayırt edicilik', 'madde güçlük', 'rjx', 'bağıl değerlendirme', 'mutlak değerlendirme', 'kapsam geçer', 'ölçme aracı'] },
    { s: 'egitim', t: 'eb-program', kw: ['bloom', 'taksonomi', 'sınama durumları', 'eğitim durumları', 'program geliştirme', 'program okuryazar', 'örtük program', 'hedef-içerik', 'kazanım'] },
    { s: 'egitim', t: 'eb-rehberlik', kw: ['rehberlik', 'psikolojik danışma', 'önleyici', 'iyileştirici', 'çare bulucu', 'bireyi tanıma', 'gizlilik ilkesi', 'gönüllülük', 'özel eğitim', 'kaynaştırma', 'ram'] },
    { s: 'egitim', t: 'eb-sinif', kw: ['sınıf yönetimi', 'istenmeyen davranış', 'önlemsel', 'gelişimsel model', 'tepkisel', 'bütünsel model', 'göz teması', 'fiziksel yakınlık'] },
    { s: 'egitim', t: 'eb-teknoloji', kw: ['yaşantı konisi', 'dale', 'assure', 'öğretim teknolojisi', 'materyal tasarım', 'görsel materyal', 'çoklu ortam'] },
    { s: 'egitim', t: 'eb-tme', kw: ['örgün eğitim', 'yaygın eğitim', 'sargın eğitim', 'teşkilat şeması', 'millî eğitim sistemi', 'meb merkez'] },
    { s: 'egitim', t: 'eb-maarif', kw: ['maarif modeli', 'türkiye yüzyılı', 'erdem-değer-eylem', 'çatı değer', 'bütüncül eğitim', 'kavramsal beceri', 'alan becerisi', 'sosyal-duygusal öğrenme'] },

    { s: 'mevzuat', t: 'mv-7528', kw: ['7528', 'öğretmenlik mesleği kanunu', 'millî eğitim akademisi', 'milli eğitim akademisi', 'hazırlık eğitimi', 'uzman öğretmen', 'başöğretmen', 'kariyer basamak'] },
    { s: 'mevzuat', t: 'mv-1739', kw: ['1739', 'millî eğitim temel kanunu', 'genellik ve eşitlik', 'fırsat ve imkân eşitliği', 'yöneltme ilkesi', 'karma eğitim'] },
    { s: 'mevzuat', t: 'mv-222', kw: ['222 sayılı', 'ilköğretim ve eğitim kanunu', 'mecburi ilköğretim', 'veli veya vasi', '180 iş günü', 'ders yılı'] },
    { s: 'mevzuat', t: 'mv-anayasa', kw: ['1982 anayasası', '2709', 'tbmm', 'milletvekili', 'çekirdek hak', 'masumiyet karinesi', 'anayasa mahkemesi', 'cumhurbaşkanı', 'yasama', 'yürütme', 'yargı', 'temel hak ve ödev'] },
    { s: 'mevzuat', t: 'mv-insan', kw: ['aihm', 'avrupa insan hakları', 'insan hakları evrensel', 'iç hukuk yolları', '10 aralık 1948', 'insan hakları'] },

    { s: 'tarih', t: 'tr-oncesi', kw: ['kut anlayışı', 'kurultay', 'töre', 'orhun', 'kök türk', 'göktürk', 'uygur', 'asya hun', 'karahanlı', 'gazneli', 'selçuklu', 'tigin'] },
    { s: 'tarih', t: 'tr-osmanli', kw: ['osmanlı', 'sened-i ittifak', 'tanzimat', 'ıslahat fermanı', 'kanun-ı esasi', 'meşrutiyet', 'padişah', 'divan-ı hümayun', 'tımar', 'devşirme', 'yenicer', 'yeniçeri'] },
    { s: 'tarih', t: 'tr-milli', kw: ['millî mücadele', 'kurtuluş savaşı', 'erzurum kongresi', 'sivas kongresi', 'amasya genelgesi', 'lozan', 'mondros', 'sevr', 'sakarya', 'inönü savaşı', 'büyük taarruz'] },
    { s: 'tarih', t: 'tr-inkilap', kw: ['tevhid-i tedrisat', 'medeni kanun', 'harf inkılabı', 'saltanatın kaldırılması', 'cumhuriyetin ilanı', 'halkçılık', 'laiklik', 'devletçilik', 'milliyetçilik', 'inkılapçılık', 'atatürk ilke'] },
    { s: 'tarih', t: 'tr-cagdas', kw: ['soğuk savaş', 'nato', 'varşova paktı', 'birleşmiş milletler', 'ii. dünya savaşı', 'i. dünya savaşı', 'bağlantısızlar', 'yumuşama dönemi', 'yumusama'] },

    { s: 'cografya', t: 'cg-konum', kw: ['mutlak konum', 'matematik konum', 'özel konum', 'göreceli konum', 'enine kıyı', 'boyuna kıyı', 'fiyort', 'kızılırmak', 'fırat', 'dicle', 'akarsu', 'plato', 'ova', 'dağlık', 'kuzey anadolu'] },
    { s: 'cografya', t: 'cg-iklim', kw: ['akdeniz iklimi', 'karadeniz iklimi', 'karasal iklim', 'maki', 'bozkır', 'karayel', 'poyraz', 'yıldız', 'lodos', 'kıble', 'samyeli', 'föhn', 'yağış', 'bitki örtüsü', 'yerel rüzgâr'] },
    { s: 'cografya', t: 'cg-nufus', kw: ['dağınık yerleşme', 'toplu yerleşme', 'seyrek nüfus', 'yoğun nüfus', 'hakkâri', 'menteşe', 'çukurova', 'çatalca', 'göç', 'kırsal yerleşme', 'nüfus yoğunluğu'] },
    { s: 'cografya', t: 'cg-ekonomi', kw: ['bor mineralleri', 'taş kömürü', 'linyit', 'boksit', 'çay tarımı', 'fındık', 'zeytin', 'pamuk', 'hidroelektrik', 'termik santral', 'yenilenebilir', 'demir yolu', 'liman', 'tarım'] },

    { s: 'sozel', t: 'sz-mantik', kw: ['bir sırada', 'oturacaktır', 'pazartesiden cumaya', 'hangi gün', 'kesinlikle yanlıştır', 'kesinlikle doğrudur', 'arasında en az', 'hemen sağında', 'hemen solunda'] },
    { s: 'sozel', t: 'sz-paragraf', kw: ['bu parçanın', 'parçada', 'ana düşüncesi', 'yardımcı düşünce', 'değinilmemiştir', 'söylenemez', 'çıkarılamaz', 'vurgulanmaktadır', 'yazar aşağıdakilerden'] },
    { s: 'sozel', t: 'sz-anlatim', kw: ['anlatım biçimi', 'betimleme', 'öyküleme', 'tartışma', 'tanık gösterme', 'örnekleme', 'düşünceyi geliştirme'] },
    { s: 'sozel', t: 'sz-cumle', kw: ['amaç-sonuç', 'neden-sonuç', 'koşul-sonuç', 'kesin olarak çıkarılabilir', 'cümlesinde', 'cümleden', 'anlam ilişkisi', 'örtülü anlam'] },
    { s: 'sozel', t: 'sz-sozcuk', kw: ['sözcüğünün anlamı', 'altı çizili', 'deyim', 'mecaz anlam', 'gerçek anlam', 'söz öbeği', 'duruluk'] },

    { s: 'sayisal', t: 'sy-geometri', kw: ['dik üçgen', 'hipotenüs', 'dikdörtgen', 'çevresi', 'alanı kaç', 'cm²', 'cm', 'kare', 'daire dilimi', 'merkez açı', 'yamuk', 'köşegen'] },
    { s: 'sayisal', t: 'sy-grafik', kw: ['daire grafiği', 'sütun grafiği', 'tablo', 'ortalaması', 'grafiğe göre', 'yüzde dağılımı'] },
    { s: 'sayisal', t: 'sy-problemler', kw: ['annenin yaşı', 'yaşının', 'yıl sonra', 'soru bankasının', 'kalan soruların', 'hareket', 'hızı', 'havuz', 'işçi'] },
    { s: 'sayisal', t: 'sy-oran', kw: ['indirim', 'zam', 'kâr', 'zarar', 'etiket fiyatı', 'oranı', '%20', '%10', 'yüzde'] },
    { s: 'sayisal', t: 'sy-mantik', kw: ['dizinin ilk', 'terim kaç', 'işlem', 'kural', 'örüntü', 'mantıksal'] },
    { s: 'sayisal', t: 'sy-temel', kw: ['işleminin sonucu', 'kaçtır?', 'toplamı aşağıdakilerden', 'rasyonel', 'üslü', 'köklü', 'faktöriyel', 'asal sayı', 'bölünebilme', 'ekok', 'ebob'] }
  ];

  function classifyQuestionTopic(text, fallbackSubjectId, fallbackTopicId) {
    const low = String(text || '').toLocaleLowerCase('tr-TR');
    let best = null;
    let bestScore = 0;

    TOPIC_KEYWORDS.forEach((entry) => {
      let score = 0;
      entry.kw.forEach((k) => {
        if (low.includes(k)) score += (k.includes(' ') ? 2.2 : 1.3);
      });
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    });

    if (best && bestScore >= 1.3) {
      return { subjectId: best.s, topicId: best.t };
    }
    return {
      subjectId: fallbackSubjectId || 'egitim',
      topicId: fallbackTopicId || ''
    };
  }

  function groupItemsIntoLines(items) {
    if (!items.length) return [];
    const sorted = items.slice().sort((a, b) => (b.y - a.y) || (a.x - b.x));
    const lines = [];
    const yTol = 4.6;

    sorted.forEach((it) => {
      let line = lines.length ? lines[lines.length - 1] : null;
      if (!line || Math.abs(line.y - it.y) > yTol) {
        line = { y: it.y, items: [] };
        lines.push(line);
      }
      line.items.push(it);
    });

    return lines.map((line) => {
      line.items.sort((a, b) => a.x - b.x);
      let joined = '';
      let prevEnd = null;
      line.items.forEach((it) => {
        if (prevEnd !== null) {
          const gap = it.x - prevEnd;
          if (gap > 2.2) joined += (gap > 16 ? '   ' : ' ');
        }
        joined += it.str;
        prevEnd = it.x + (it.w || it.str.length * 4);
      });
      return joined.replace(/\s+\n/g, '\n').trim();
    }).filter(Boolean);
  }

  function extractPageLines(textContent, pageWidth, pageHeight) {
    const raw = (textContent && textContent.items) || [];
    const items = [];
    raw.forEach((it) => {
      const str = String(it.str || '');
      if (!str.trim()) return;
      const x = it.transform ? it.transform[4] : 0;
      const y = it.transform ? it.transform[5] : 0;
      // Filter header/footer page numbers & watermarks
      if (y > pageHeight * 0.955 || y < pageHeight * 0.038) return;
      items.push({ str, x, y, w: it.width || 0 });
    });

    if (!items.length) return [];

    // Detect 2-column Turkish exam layout via center gutter check
    const mid = pageWidth * 0.50;
    const leftCount = items.filter((it) => (it.x + it.w * 0.5) < pageWidth * 0.45).length;
    const rightCount = items.filter((it) => it.x > pageWidth * 0.53).length;
    const crossingMid = items.filter((it) => it.x < pageWidth * 0.45 && (it.x + it.w) > pageWidth * 0.57 && it.str.trim().length > 10).length;
    const isTwoCol = leftCount >= 8 && rightCount >= 8 && crossingMid <= 2;

    if (isTwoCol) {
      const leftItems = items.filter((it) => it.x < mid - 4);
      const rightItems = items.filter((it) => it.x >= mid - 4);
      return groupItemsIntoLines(leftItems).concat(groupItemsIntoLines(rightItems));
    }
    return groupItemsIntoLines(items);
  }

  function extractAnswerKeyFromLines(allLines) {
    const keyMap = {};
    const letterToIdx = { A: 0, B: 1, C: 2, D: 3, E: 4 };

    // Find answer key start if explicitly labeled
    let startIdx = Math.max(0, allLines.length - 120);
    for (let i = allLines.length - 1; i >= 0; i--) {
      if (/(?:CEVAP|YANIT)\s*ANAHTAR/i.test(allLines[i])) {
        startIdx = i;
        break;
      }
    }

    const tail = allLines.slice(startIdx);

    // Format 1: Numbered pairs like "1.A 2.C 3.D" / "1-A 2-C" / "1) A"
    tail.forEach((line) => {
      const pairs = line.match(/\b(\d{1,3})\s*[-.:)\s]\s*([A-E])\b/g);
      if (pairs && pairs.length >= 2) {
        pairs.forEach((p) => {
          const m = p.match(/^(\d{1,3})\s*[-.:)\s]\s*([A-E])$/);
          if (m) {
            const num = parseInt(m[1], 10);
            if (num >= 1 && num <= 200) keyMap[num] = letterToIdx[m[2]];
          }
        });
      }
    });

    // Format 2: Tabular 2-row grids ("1 2 3 4 5" followed by "A C D B E")
    for (let i = 0; i + 1 < tail.length; i++) {
      const nums = tail[i].match(/^\s*(\d{1,3}(?:\s+\d{1,3}){2,})\s*$/);
      const ltrs = tail[i + 1].match(/^\s*([A-E](?:\s+[A-E]){2,})\s*$/);
      if (nums && ltrs) {
        const nArr = nums[1].trim().split(/\s+/).map(Number);
        const lArr = ltrs[1].trim().split(/\s+/);
        if (nArr.length === lArr.length) {
          for (let k = 0; k < nArr.length; k++) {
            if (nArr[k] >= 1 && nArr[k] <= 200) keyMap[nArr[k]] = letterToIdx[lArr[k]];
          }
        }
      }
    }

    return keyMap;
  }

  function splitInlineOptions(line) {
    // Split lines like "A) 12   B) 18   C) 24" into individual option segments
    const parts = line.split(/(?=(?:^|\s{2,})[A-E][).:-]\s+)/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) return parts;
    // Also handle single space before B) C) D) E) when A) is present
    if (/^A[).]\s+/.test(line) && /\s+B[).]\s+/.test(line)) {
      return line.split(/\s+(?=[B-E][).]\s+)/).map((p) => p.trim()).filter(Boolean);
    }
    return [line];
  }

  function parseExamLines(allLines, keyMap, opts) {
    const o = opts || {};
    const letterToIdx = { A: 0, B: 1, C: 2, D: 3, E: 4 };
    const questions = [];
    let current = null;
    let stopAtKey = false;
    let skippedCount = 0;

    function flushCurrent() {
      if (!current) return;
      const stem = current.stemLines.join(' ').replace(/\s+/g, ' ').trim();
      const hasAllFive = [0, 1, 2, 3, 4].every((k) => current.opts[k] && current.opts[k].trim().length > 0);
      if (stem.length >= 12 && hasAllFive) {
        let ans = current.answer;
        if (ans < 0 && keyMap && keyMap[current.num] !== undefined) {
          ans = keyMap[current.num];
        }
        const combinedText = stem + ' ' + current.opts.join(' ');
        const cls = o.autoClassify
          ? classifyQuestionTopic(combinedText, o.subjectId, o.topicId)
          : { subjectId: o.subjectId || 'egitim', topicId: o.topicId || '' };

        questions.push({
          tempId: 'ext_' + current.num + '_' + questions.length + '_' + Math.random().toString(36).slice(2, 6),
          num: current.num,
          selected: true,
          subjectId: cls.subjectId,
          topicId: cls.topicId,
          source: o.source || 'Diğer / Kendi Notlarım',
          examStyle: o.examStyle || 'AGS Tarzı',
          difficulty: o.difficulty || 'orta',
          stem,
          options: [0, 1, 2, 3, 4].map((k) => current.opts[k].trim()),
          answer: ans,
          explanation: current.expLines.join(' ').replace(/\s+/g, ' ').trim()
        });
      } else {
        skippedCount += 1;
      }
      current = null;
    }

    for (let i = 0; i < allLines.length; i++) {
      const rawLine = allLines[i].trim();
      if (!rawLine) continue;

      if (/(?:CEVAP|YANIT)\s*ANAHTAR/i.test(rawLine)) {
        stopAtKey = true;
        flushCurrent();
        continue;
      }
      if (stopAtKey) continue;

      // Ignore obvious exam-cover headers / copyright footers
      if (/^(?:TEST\s+\d+|SÜRE:|TOPLAM\s+SORU)/i.test(rawLine)) continue;

      // New question start: Arabic digits only (never Roman numerals I., II., III.)
      const qStart = rawLine.match(/^(\d{1,3})\s*[.)]\s+(.+)$/);
      const isOptionSeq = current && current.phase === 'opt' && current.opts[4];
      if (qStart) {
        const qNum = parseInt(qStart[1], 10);
        const looksLikeNext = !current || isOptionSeq || qNum === current.num + 1 || qNum === 1;
        if (qNum >= 1 && qNum <= 150 && looksLikeNext) {
          flushCurrent();
          current = {
            num: qNum,
            stemLines: [qStart[2].trim()],
            opts: ['', '', '', '', ''],
            lastOptIdx: -1,
            answer: -1,
            expLines: [],
            phase: 'stem'
          };
          continue;
        }
      }

      if (!current) continue;

      const ansMatch = rawLine.match(/^(?:Cevap|Doğru\s*Cevap|Yanıt)\s*[:=-]\s*([A-Ea-e])/i);
      const expMatch = rawLine.match(/^(?:Açıklama|Çözüm)\s*[:=-]\s*(.+)/i);
      if (ansMatch) {
        current.answer = letterToIdx[ansMatch[1].toUpperCase()];
        current.phase = 'meta';
        continue;
      }
      if (expMatch) {
        current.expLines.push(expMatch[1].trim());
        current.phase = 'exp';
        continue;
      }

      const chunks = splitInlineOptions(rawLine);
      let consumedAsOpt = false;
      chunks.forEach((chunk) => {
        const optM = chunk.match(/^([A-E])[).:-]\s*(.+)/);
        if (optM) {
          const oi = letterToIdx[optM[1]];
          current.opts[oi] = optM[2].trim();
          current.lastOptIdx = oi;
          current.phase = 'opt';
          consumedAsOpt = true;
        } else if (consumedAsOpt && current.lastOptIdx >= 0) {
          current.opts[current.lastOptIdx] += ' ' + chunk;
        }
      });
      if (consumedAsOpt) continue;

      if (current.phase === 'stem') {
        current.stemLines.push(rawLine);
      } else if (current.phase === 'opt' && current.lastOptIdx >= 0 && current.lastOptIdx < 5) {
        current.opts[current.lastOptIdx] += ' ' + rawLine;
      } else if (current.phase === 'exp') {
        current.expLines.push(rawLine);
      }
    }

    flushCurrent();
    return { questions, skippedCount };
  }

  async function extractQuestionsFromPdf(file, opts, onProgress) {
    const o = opts || {};
    const maxPages = Math.min(80, Math.max(1, Number(o.maxPages) || 60));
    const arrayBuffer = await file.arrayBuffer();
    const pdfjsLib = await ensurePdfJs();

    if (!pdfjsLib) {
      return {
        ok: false,
        reason: 'offline_no_pdfjs',
        fileName: file.name,
        message: 'PDF metin çıkarıcı (PDF.js) henüz önbellekte değil. İlk kullanımda 1 kez internete bağlıyken açman yeterli; sonrasında iPad\'de tamamen çevrimdışı çalışır.'
      };
    }

    const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = doc.numPages;
    const pagesToScan = Math.min(totalPages, maxPages);
    const allLines = [];
    let totalChars = 0;

    for (let pageNum = 1; pageNum <= pagesToScan; pageNum++) {
      if (typeof onProgress === 'function') {
        onProgress({ page: pageNum, total: pagesToScan, fileName: file.name });
      }
      const page = await doc.getPage(pageNum);
      const vp = page.getViewport({ scale: 1.0 });
      const tc = await page.getTextContent();
      const lines = extractPageLines(tc, vp.width, vp.height);
      lines.forEach((l) => {
        totalChars += l.length;
        allLines.push(l);
      });
    }

    const isLikelyScannedImage = totalChars < Math.max(120, pagesToScan * 40);
    const keyMap = extractAnswerKeyFromLines(allLines);
    const { questions, skippedCount } = parseExamLines(allLines, keyMap, o);

    return {
      ok: true,
      fileName: file.name,
      pageCount: totalPages,
      scannedPages: pagesToScan,
      totalChars,
      isLikelyScannedImage,
      answerKeyFoundCount: Object.keys(keyMap).length,
      skippedCount,
      questions
    };
  }

  window.AGS.PdfScanner = {
    ensurePdfJs,
    scanPdfFile,
    scanPdfRawBytes,
    summarize,
    extractQuestionsFromPdf,
    classifyQuestionTopic
  };
})();

