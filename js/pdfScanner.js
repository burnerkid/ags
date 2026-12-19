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

  window.AGS.PdfScanner = {
    ensurePdfJs,
    scanPdfFile,
    scanPdfRawBytes,
    summarize
  };
})();
