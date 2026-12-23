/**
 * ============================================================================
 * NightMode — Preserved Starry Diamond Canvas & Scroll-Snap Engine (R3 Baseline)
 * ============================================================================
 * Extracted from the original Night Mode experience and strictly scoped under
 * #nightView so Day Mode and Home Gallery remain completely isolated.
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var containerEl = null;
  var canvas = null;
  var ctx = null;
  var chapterStampEl = null;
  var storyScrollEl = null;
  var progressRailEl = null;
  var scrollCueEl = null;

  var chapters = [];
  var manifestSongs = {};
  var callbacks = {};

  var slideEls = [];
  var songChipEls = [];
  var slideVideos = [];
  var railDotEls = [];

  var width = window.innerWidth;
  var height = window.innerHeight;
  var dpr = 1;
  var currentChapter = 0;
  var userScrolled = false;
  var isMounted = false;
  var rafId = null;

  var portraitImg = null;
  var particles = [];
  var bgStars = [];
  var chapterStartTime = performance.now();
  var lastFrameTime = 0;

  var pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
  var sprites = null;
  var moonSprite = null;
  var observer = null;
  var eventsBound = false;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function createSprites() {
    var dCanvas = document.createElement("canvas");
    dCanvas.width = 64;
    dCanvas.height = 64;
    var d = dCanvas.getContext("2d");
    var cx = 32;
    var cy = 32;
    var pts = [
      { p1: { x: cx, y: 2 }, p2: { x: 58, y: cy }, c: "#f8fafc" },
      { p1: { x: 58, y: cy }, p2: { x: cx, y: 62 }, c: "#94a3b8" },
      { p1: { x: cx, y: 62 }, p2: { x: 6, y: cy }, c: "#cbd5e1" },
      { p1: { x: 6, y: cy }, p2: { x: cx, y: 2 }, c: "#ffffff" },
    ];
    pts.forEach(function (f) {
      d.beginPath();
      d.moveTo(cx, cy);
      d.lineTo(f.p1.x, f.p1.y);
      d.lineTo(f.p2.x, f.p2.y);
      d.closePath();
      d.fillStyle = f.c;
      d.fill();
    });
    d.beginPath();
    d.moveTo(cx, 13);
    d.lineTo(47, cy);
    d.lineTo(cx, 51);
    d.lineTo(17, cy);
    d.closePath();
    d.fillStyle = "#ffffff";
    d.fill();

    var gCanvas = document.createElement("canvas");
    gCanvas.width = 64;
    gCanvas.height = 64;
    var g = gCanvas.getContext("2d");
    var gg = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    gg.addColorStop(0, "rgba(255,255,255,0.95)");
    gg.addColorStop(0.35, "rgba(224,242,254,0.4)");
    gg.addColorStop(1, "rgba(224,242,254,0)");
    g.fillStyle = gg;
    g.fillRect(0, 0, 64, 64);

    var sCanvas = document.createElement("canvas");
    sCanvas.width = 96;
    sCanvas.height = 96;
    var s = sCanvas.getContext("2d");
    function ray(ang, len, w, a) {
      s.save();
      s.translate(48, 48);
      s.rotate(ang);
      var rg = s.createLinearGradient(-len, 0, len, 0);
      rg.addColorStop(0, "rgba(255,255,255,0)");
      rg.addColorStop(0.5, "rgba(255,255,255," + a + ")");
      rg.addColorStop(1, "rgba(255,255,255,0)");
      s.fillStyle = rg;
      s.beginPath();
      s.ellipse(0, 0, len, w, 0, 0, Math.PI * 2);
      s.fill();
      s.restore();
    }
    ray(0, 44, 1.5, 0.95);
    ray(Math.PI / 2, 46, 1.5, 0.95);
    ray(Math.PI / 4, 18, 0.9, 0.5);
    ray(-Math.PI / 4, 18, 0.9, 0.5);

    return { diamond: dCanvas, glow: gCanvas, glint: sCanvas };
  }

  function createHalfMoonSprite() {
    var c = document.createElement("canvas");
    c.width = 220;
    c.height = 220;
    var m = c.getContext("2d");
    var cx = 110;
    var cy = 110;
    var r = 46;

    var halo = m.createRadialGradient(cx + 8, cy, r * 0.4, cx, cy, 106);
    halo.addColorStop(0, "rgba(224,242,254,0.34)");
    halo.addColorStop(0.5, "rgba(186,230,253,0.1)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    m.fillStyle = halo;
    m.fillRect(0, 0, 220, 220);

    m.save();
    m.translate(cx, cy);
    m.rotate(-0.28);
    m.beginPath();
    m.arc(0, 0, r, 0, Math.PI * 2);
    m.fillStyle = "rgba(15,23,42,0.4)";
    m.fill();

    m.beginPath();
    m.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    m.quadraticCurveTo(-4, 0, 0, -r);
    m.closePath();
    var mg = m.createLinearGradient(-4, 0, r, 0);
    mg.addColorStop(0, "#94a3b8");
    mg.addColorStop(0.35, "#e2e8f0");
    mg.addColorStop(1, "#ffffff");
    m.fillStyle = mg;
    m.fill();
    m.restore();
    return c;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function drawHeartPath(g, cx, cy, scale) {
    g.beginPath();
    for (var t = 0; t <= Math.PI * 2 + 0.03; t += 0.04) {
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      var px = cx + x * scale;
      var py = cy + y * scale;
      if (t === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
  }

  function drawSceneArtwork(scene) {
    var w = 720;
    var h = 540;
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    var g = c.getContext("2d");

    g.fillStyle = "#000000";
    g.fillRect(0, 0, w, h);

    var cx = w * 0.5;
    var cy = h * 0.5;

    if (scene === "first_call") {
      var cardW = 240;
      var cardH = 340;
      var px = cx - 150;
      var py = cy - 170;

      g.strokeStyle = "#ffffff";
      g.lineWidth = 6;
      roundRect(g, px, py, cardW, cardH, 28);
      g.stroke();

      var kurtaGrad = g.createRadialGradient(px + cardW * 0.5, py + 170, 12, px + cardW * 0.5, py + 200, 150);
      kurtaGrad.addColorStop(0, "#e2e8f0");
      kurtaGrad.addColorStop(1, "rgba(255,255,255,0.22)");
      g.fillStyle = kurtaGrad;

      g.beginPath();
      g.arc(px + cardW * 0.5, py + 115, 42, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(px + 42, py + cardH - 18);
      g.quadraticCurveTo(px + 46, py + 172, px + cardW * 0.5, py + 165);
      g.quadraticCurveTo(px + cardW - 46, py + 172, px + cardW - 42, py + cardH - 18);
      g.closePath();
      g.fill();

      var wx = cx + 150;
      var wy = cy - 20;
      g.fillStyle = "rgba(255,255,255,0.14)";
      roundRect(g, wx - 56, wy - 72, 112, 144, 24);
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 5;
      g.stroke();

      g.fillStyle = "rgba(255,255,255,0.48)";
      roundRect(g, wx - 28, wy - 128, 56, 56, 8);
      g.fill();
      roundRect(g, wx - 28, wy + 72, 56, 56, 8);
      g.fill();

      g.fillStyle = "#ffffff";
      g.font = '700 32px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("10:35", wx, wy - 10);
      g.font = '600 18px "Plus Jakarta Sans", sans-serif';
      g.fillText("→ 11:47 ♥", wx, wy + 26);
    } else if (scene === "dec15_post") {
      var fw = 280;
      var fh = 330;
      var fx = cx - fw * 0.5;
      var fy = cy - fh * 0.5;

      g.fillStyle = "rgba(255,255,255,0.1)";
      roundRect(g, fx, fy, fw, fh, 18);
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 5;
      g.stroke();

      g.fillStyle = "rgba(255,255,255,0.22)";
      roundRect(g, fx + 22, fy + 22, fw - 44, 210, 10);
      g.fill();

      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(cx, fy + 106, 30, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(cx, fy + 195, 58, Math.PI, 0);
      g.fill();

      drawHeartPath(g, cx - 72, fy + 280, 1.45);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 4;
      g.stroke();

      g.fillStyle = "#ffffff";
      g.font = '600 22px "Cinzel", Georgia, serif';
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText("15 DEC · ♡", cx - 32, fy + 282);
    } else if (scene === "soulmates_ny") {
      g.strokeStyle = "#ffffff";
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(cx - 48, cy - 20, 130, 82, -0.35, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "#cbd5e1";
      g.beginPath();
      g.ellipse(cx + 48, cy - 20, 130, 82, 0.35, 0, Math.PI * 2);
      g.stroke();

      drawHeartPath(g, cx, cy - 22, 4.4);
      g.fillStyle = "#ffffff";
      g.fill();

      g.fillStyle = "#ffffff";
      g.font = '600 34px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.fillText("1:26 AM · SOULMATES", cx, cy + 145);
    } else if (scene === "blue_earpod") {
      var tw = 310;
      var th = 220;
      var tx = cx - 175;
      var ty = cy - 115;

      g.fillStyle = "rgba(255,255,255,0.1)";
      roundRect(g, tx, ty, tw, th, 20);
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 6;
      g.stroke();

      g.fillStyle = "#e2e8f0";
      g.beginPath();
      g.arc(tx + tw * 0.5, ty + 78, 30, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(tx + 72, ty + th - 14);
      g.quadraticCurveTo(tx + 82, ty + 122, tx + tw * 0.5, ty + 116);
      g.quadraticCurveTo(tx + tw - 82, ty + 122, tx + tw - 72, ty + th - 14);
      g.closePath();
      g.fill();

      var ex = cx + 190;
      var ey = cy - 45;
      g.fillStyle = "#ffffff";
      g.strokeStyle = "#ffffff";
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(ex, ey, 26, 32, -0.25, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      roundRect(g, ex - 8, ey + 20, 18, 92, 9);
      g.fill();
      g.stroke();

      [48, 74, 100].forEach(function (r, i) {
        g.beginPath();
        g.arc(ex - 10, ey, r, Math.PI * 0.75, Math.PI * 1.25);
        g.strokeStyle = "rgba(255,255,255," + (0.85 - i * 0.22) + ")";
        g.lineWidth = 4;
        g.stroke();
      });

      g.fillStyle = "#ffffff";
      g.font = '600 30px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.fillText('1:07 AM · "heiiii"', cx, cy + 165);
    } else if (scene === "jan26_celebration") {
      var fColors = ["#ffffff", "#dbeafe", "#e2e8f0", "#ffffff"];
      var bursts = [
        { x: cx - 150, y: cy - 85, r: 90 },
        { x: cx + 150, y: cy - 70, r: 100 },
        { x: cx, y: cy - 110, r: 120 },
      ];
      bursts.forEach(function (b, bi) {
        g.strokeStyle = fColors[bi % fColors.length];
        g.lineWidth = 3.5;
        for (var k = 0; k < 18; k++) {
          var ang = (k / 18) * Math.PI * 2;
          g.beginPath();
          g.moveTo(b.x + Math.cos(ang) * 16, b.y + Math.sin(ang) * 16);
          g.lineTo(b.x + Math.cos(ang) * b.r, b.y + Math.sin(ang) * b.r);
          g.stroke();
        }
      });

      drawHeartPath(g, cx, cy + 45, 5.2);
      g.fillStyle = "#ffffff";
      g.fill();

      g.fillStyle = "#ffffff";
      g.font = '600 32px "Cinzel", Georgia, serif';
      g.textAlign = "center";
      g.fillText("3:06 AM · CELEBRATION", cx, cy + 178);
    } else if (scene === "midnight_couple") {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(cx + 150, cy - 130, 44, -Math.PI / 2, Math.PI / 2);
      g.quadraticCurveTo(cx + 146, cy - 130, cx + 150, cy - 174);
      g.closePath();
      g.fill();

      var aura = g.createRadialGradient(cx, cy + 25, 20, cx, cy + 25, 195);
      aura.addColorStop(0, "rgba(255,255,255,0.42)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = aura;
      g.beginPath();
      g.arc(cx, cy + 25, 195, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(cx - 42, cy - 42, 26, 0, Math.PI * 2);
      g.arc(cx + 42, cy - 28, 24, 0, Math.PI * 2);
      g.fill();
      roundRect(g, cx - 72, cy - 8, 60, 150, 22);
      g.fill();
      roundRect(g, cx + 14, cy + 4, 56, 138, 22);
      g.fill();

      drawHeartPath(g, cx, cy + 52, 2.2);
      g.fillStyle = "#ffffff";
      g.fill();
    }

    return c;
  }

  function getStageBox() {
    if (width >= 900) {
      return {
        x: width * 0.44,
        y: height * 0.08,
        w: width * 0.52,
        h: height * 0.78,
      };
    }
    return {
      x: width * 0.04,
      y: Math.max(96, height * 0.12),
      w: width * 0.92,
      h: Math.max(190, height * 0.47),
    };
  }

  function buildParticlesForChapter(idx) {
    if (!chapters.length) return;
    var ch = chapters[idx];
    var box = getStageBox();
    var isPhone = width < 760;

    var source, srcX, srcY, srcW, srcH;
    var isRealPhoto = false;

    if (ch.scene === "birthday_finale" && portraitImg) {
      isRealPhoto = true;
      source = portraitImg;
      if (isPhone) {
        srcX = portraitImg.width * 0.16;
        srcY = 0;
        srcW = portraitImg.width * 0.72;
        srcH = portraitImg.height * 0.96;
      } else {
        srcX = 0;
        srcY = 0;
        srcW = portraitImg.width;
        srcH = portraitImg.height;
      }
      // Composite upright portrait + diamond-pixel "Riddhu" name cleanly onto an offscreen canvas
      var compW = 920;
      var compH = Math.round(compW * (srcH / srcW) + 125);
      var comp = document.createElement("canvas");
      comp.width = compW;
      comp.height = compH;
      var cc = comp.getContext("2d");
      cc.fillStyle = "#000000";
      cc.fillRect(0, 0, compW, compH);
      cc.drawImage(portraitImg, srcX, srcY, srcW, srcH, 0, 0, compW, compH - 125);
      cc.fillStyle = "#ffffff";
      cc.font = '700 108px "Cinzel", Georgia, serif';
      cc.textAlign = "center";
      cc.textBaseline = "middle";
      cc.fillText("Riddhu", compW * 0.5, compH - 60);
      source = comp;
      srcX = 0;
      srcY = 0;
      srcW = compW;
      srcH = compH;
    } else {
      source = drawSceneArtwork(ch.scene);
      srcX = 0;
      srcY = 0;
      srcW = source.width;
      srcH = source.height;
    }

    var srcRatio = srcW / srcH;
    var boxRatio = box.w / box.h;
    var drawW, drawH;
    if (srcRatio > boxRatio) {
      drawW = box.w;
      drawH = box.w / srcRatio;
    } else {
      drawH = box.h;
      drawW = box.h * srcRatio;
    }
    var rect = {
      x: box.x + (box.w - drawW) * 0.5,
      y: box.y + (box.h - drawH) * 0.5,
      w: drawW,
      h: drawH,
    };

    var targetCols = isPhone ? 148 : 180;
    var effectiveStep = Math.min(4.2, rect.w / targetCols);
    effectiveStep = clamp(effectiveStep, 1.9, 4.5);

    var cols = Math.max(40, Math.floor(rect.w / effectiveStep));
    var rows = Math.max(30, Math.floor(rect.h / effectiveStep));

    var off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    var oCtx = off.getContext("2d");
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = "high";
    oCtx.drawImage(source, srcX, srcY, srcW, srcH, 0, 0, cols, rows);

    var data = oCtx.getImageData(0, 0, cols, rows).data;
    var lumGrid = new Float32Array(cols * rows);
    var nonZero = [];

    for (var i = 0; i < cols * rows; i++) {
      var k = i * 4;
      var lum =
        ((0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255) *
        (data[k + 3] / 255);
      lumGrid[i] = lum;
      if (lum > 0.02) nonZero.push(lum);
    }

    var hiRef = 0.95;
    if (nonZero.length > 20) {
      nonZero.sort(function (a, b) {
        return a - b;
      });
      hiRef = Math.max(0.28, nonZero[Math.floor(nonZero.length * 0.985)]);
    }

    var blurH = new Float32Array(cols * rows);
    var blurV = new Float32Array(cols * rows);
    var rBlur = 4;
    var gy, gx, sum, cnt, x, y;

    for (gy = 0; gy < rows; gy++) {
      var rowOff = gy * cols;
      for (gx = 0; gx < cols; gx++) {
        sum = 0;
        cnt = 0;
        for (x = Math.max(0, gx - rBlur); x <= Math.min(cols - 1, gx + rBlur); x++) {
          sum += lumGrid[rowOff + x];
          cnt++;
        }
        blurH[rowOff + gx] = sum / cnt;
      }
    }
    for (gy = 0; gy < rows; gy++) {
      for (gx = 0; gx < cols; gx++) {
        sum = 0;
        cnt = 0;
        for (y = Math.max(0, gy - rBlur); y <= Math.min(rows - 1, gy + rBlur); y++) {
          sum += blurH[y * cols + gx];
          cnt++;
        }
        blurV[gy * cols + gx] = sum / cnt;
      }
    }

    var newPts = [];
    var normDenom = Math.max(0.2, hiRef - 0.012);
    var detailBoost = isRealPhoto ? 1.4 : 0.65;
    var cutoff = 0.06;

    for (gy = 0; gy < rows; gy++) {
      for (gx = 0; gx < cols; gx++) {
        var idxFlat = gy * cols + gx;
        var rawLum = lumGrid[idxFlat];
        var normLum = clamp((rawLum - 0.012) / normDenom, 0, 1);
        var normBlur = clamp((blurV[idxFlat] - 0.012) / normDenom, 0, 1);
        var localEnhanced = clamp(normLum + (normLum - normBlur) * detailBoost, 0, 1);

        var edge = 0;
        if (gx > 0 && gx < cols - 1 && gy > 0 && gy < rows - 1) {
          var sxEdge =
            -lumGrid[(gy - 1) * cols + gx - 1] +
            lumGrid[(gy - 1) * cols + gx + 1] -
            2 * lumGrid[gy * cols + gx - 1] +
            2 * lumGrid[gy * cols + gx + 1] -
            lumGrid[(gy + 1) * cols + gx - 1] +
            lumGrid[(gy + 1) * cols + gx + 1];
          var syEdge =
            -lumGrid[(gy - 1) * cols + gx - 1] -
            2 * lumGrid[(gy - 1) * cols + gx] -
            lumGrid[(gy - 1) * cols + gx + 1] +
            lumGrid[(gy + 1) * cols + gx - 1] +
            2 * lumGrid[(gy + 1) * cols + gx] +
            lumGrid[(gy + 1) * cols + gx + 1];
          edge = clamp(Math.hypot(sxEdge, syEdge) * 0.85, 0, 1);
        }

        if (isRealPhoto && rawLum < 0.032 && edge < 0.14) continue;
        if (rawLum < 0.018 && edge < 0.14) continue;

        var intensity = clamp(0.82 * Math.pow(localEnhanced, 0.95) + 0.22 * edge, 0, 1);
        if (intensity < cutoff) continue;

        var tx = rect.x + (gx + 0.5) * (rect.w / cols);
        var ty = rect.y + (gy + 0.5) * (rect.h / rows);
        var old = particles[newPts.length % Math.max(1, particles.length)];
        var sx = old ? old.x : width * (0.1 + Math.random() * 0.8);
        var sy = old ? old.y : height * (0.1 + Math.random() * 0.7);
        var size = lerp(effectiveStep * 0.62, effectiveStep * 1.18, Math.pow(intensity, 0.82));

        newPts.push({
          tx: tx,
          ty: ty,
          sx: sx,
          sy: sy,
          x: sx,
          y: sy,
          ox: 0,
          oy: 0,
          vx: 0,
          vy: 0,
          delay: Math.random() * 0.35,
          dur: 1.35 + Math.random() * 0.45,
          arc: (Math.random() - 0.5) * 90,
          brightness: intensity,
          size: size,
          alpha: clamp(0.18 + intensity * 0.82, 0.08, 1),
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 1.5 + Math.random() * 2.5,
          glintGate: 0.78 + Math.random() * 0.2,
          energy: 0,
        });
      }
    }

    particles = newPts;
    chapterStartTime = performance.now();
  }

  function buildAmbientEnvironment() {
    var starCount = Math.floor(clamp((width * height) / 7500, 95, 220));
    bgStars = [];
    for (var i = 0; i < starCount; i++) {
      var hero = Math.random() < 0.14;
      bgStars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: hero ? 2.0 + Math.random() * 1.2 : 0.8 + Math.random() * 1.2,
        alpha: hero ? 0.65 + Math.random() * 0.35 : 0.28 + Math.random() * 0.55,
        speed: 1.0 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        hero: hero,
      });
    }
  }

  function animate(now) {
    if (!isMounted) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(animate);
    if (!lastFrameTime) lastFrameTime = now;
    var dt = Math.min(0.04, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    var elapsed = (now - chapterStartTime) / 1000;
    var timeSec = now / 1000;

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    var glints = [];
    var i;
    for (i = 0; i < bgStars.length; i++) {
      var st = bgStars[i];
      var tw = 0.42 + 0.58 * Math.sin(timeSec * st.speed + st.phase);
      var a = st.alpha * tw;
      ctx.globalAlpha = a;
      ctx.fillStyle = st.hero ? "#ffffff" : "#dbeafe";
      ctx.fillRect(st.x - st.size * 0.5, st.y - st.size * 0.5, st.size, st.size);
      if (st.hero || tw > 0.72) glints.push(st.x, st.y, st.size, a, tw, st.hero);
    }

    if (glints.length > 0) {
      ctx.globalCompositeOperation = "lighter";
      for (i = 0; i < glints.length; i += 6) {
        var gSize = glints[i + 2] * (glints[i + 5] ? 9 : 7) * (0.65 + 0.5 * glints[i + 4]);
        ctx.globalAlpha = clamp(glints[i + 3] * 0.85, 0, 1);
        ctx.drawImage(sprites.glint, glints[i] - gSize * 0.5, glints[i + 1] - gSize * 0.5, gSize, gSize);
      }
      ctx.globalCompositeOperation = "source-over";
    }

    var mSize = clamp(Math.min(width, height) * 0.22, 110, 175);
    ctx.globalAlpha = 0.88;
    ctx.drawImage(moonSprite, width * 0.88 - mSize * 0.5, Math.max(90, height * 0.14) - mSize * 0.5, mSize, mSize);

    pointer.vx *= 0.84;
    pointer.vy *= 0.84;
    var springK = 44;
    var damp = Math.exp(-13.2 * dt);
    var hoverRad = width < 760 ? 58 : 80;
    var hoverRadSq = hoverRad * hoverRad;
    var sparkleQueue = [];

    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      var prog = clamp((elapsed - p.delay) / p.dur, 0, 1);
      var ax, ay;
      if (prog < 1) {
        var e = easeInOutCubic(prog);
        var arc = Math.sin(prog * Math.PI) * p.arc;
        ax = lerp(p.sx, p.tx, e) + arc * 0.35;
        ay = lerp(p.sy, p.ty, e) - Math.abs(arc) * 0.2;
      } else {
        ax = p.tx;
        ay = p.ty;
      }

      if (pointer.active) {
        var dx = ax + p.ox - pointer.x;
        var dy = ay + p.oy - pointer.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < hoverRadSq && d2 > 0.01) {
          var dist = Math.sqrt(d2);
          var fall = 1 - dist / hoverRad;
          var force = 250 * fall * fall * dt;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
          p.energy = Math.max(p.energy, fall * 0.85);
        }
      }

      if (p.ox !== 0 || p.oy !== 0 || p.vx !== 0 || p.vy !== 0) {
        p.vx = (p.vx - p.ox * springK * dt) * damp;
        p.vy = (p.vy - p.oy * springK * dt) * damp;
        p.ox += p.vx * dt;
        p.oy += p.vy * dt;
      }
      if (p.energy > 0) p.energy = Math.max(0, p.energy - dt * 2.2);

      var drawX = ax + p.ox;
      var drawY = ay + p.oy;
      p.x = drawX;
      p.y = drawY;

      var pTw = 0.5 + 0.5 * Math.sin(timeSec * p.twinkleSpeed + p.phase);
      var sz = p.size * (1 + p.energy * 0.25);

      ctx.globalAlpha = clamp(p.alpha * (0.86 + 0.14 * pTw) + p.energy * 0.35, 0.06, 1);
      ctx.drawImage(sprites.diamond, drawX - sz * 0.5, drawY - sz * 0.5, sz, sz);
      if ((p.brightness > 0.72 && pTw > p.glintGate) || p.energy > 0.35) {
        sparkleQueue.push(drawX, drawY, sz, pTw, p.energy);
      }
    }

    if (sparkleQueue.length > 0) {
      ctx.globalCompositeOperation = "lighter";
      for (var sIdx = 0; sIdx < sparkleQueue.length; sIdx += 5) {
        var gSz = sparkleQueue[sIdx + 2] * (2.5 + 1.8 * (sparkleQueue[sIdx + 3] + sparkleQueue[sIdx + 4]));
        ctx.globalAlpha = clamp(0.32 + sparkleQueue[sIdx + 4] * 0.65, 0, 1);
        ctx.drawImage(sprites.glint, sparkleQueue[sIdx] - gSz * 0.5, sparkleQueue[sIdx + 1] - gSz * 0.5, gSz, gSz);
      }
    }
  }

  function buildSlidesAndRail() {
    if (!storyScrollEl || !progressRailEl) return;
    storyScrollEl.innerHTML = "";
    progressRailEl.innerHTML = "";
    slideEls = [];
    songChipEls = [];
    slideVideos = [];
    railDotEls = [];

    if (observer) {
      observer.disconnect();
      observer = null;
    }

    chapters.forEach(function (ch, idx) {
      var slide = document.createElement("section");
      slide.className = "chapter-slide" + (idx === 0 ? " is-active" : "");
      slide.dataset.idx = String(idx);

      var mediaHtml = "";
      if (ch.media && ch.media.video) {
        mediaHtml =
          '<div class="memory-media-wrap"><video class="memory-video" src="' +
          escapeHtml(ch.media.video) +
          '" controls playsinline></video></div>';
      } else if (ch.media && ch.media.photo) {
        mediaHtml =
          '<div class="memory-media-wrap"><img class="memory-photo" src="' +
          escapeHtml(ch.media.photo) +
          '" alt="' +
          escapeHtml(ch.title) +
          '" /></div>';
      }

      var songObj = ch.songId && manifestSongs[ch.songId] ? manifestSongs[ch.songId] : null;
      var songTitle = songObj ? songObj.title + " (" + songObj.artist + ")" : "Romantic Chorus";
      var songHtml =
        '<div class="song-chip"><span class="song-bars" aria-hidden="true"><i></i><i></i><i></i></span><span>' +
        escapeHtml(songTitle) +
        "</span></div>";

      slide.innerHTML =
        '<article class="story-card">' +
        '<div class="card-date">' +
        escapeHtml(ch.date) +
        "</div>" +
        '<h2 class="card-title">' +
        escapeHtml(ch.title) +
        "</h2>" +
        '<p class="card-body">' +
        escapeHtml(ch.body) +
        "</p>" +
        mediaHtml +
        songHtml +
        "</article>";

      storyScrollEl.appendChild(slide);
      slideEls.push(slide);
      songChipEls.push(slide.querySelector(".song-chip"));
      slideVideos.push(slide.querySelector("video"));

      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "rail-dot" + (idx === 0 ? " active" : "");
      dot.setAttribute("aria-label", "Chapter " + (idx + 1));
      dot.addEventListener("click", function () {
        slide.scrollIntoView({ behavior: "smooth" });
      });
      progressRailEl.appendChild(dot);
      railDotEls.push(dot);
    });

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        function (entries) {
          if (!isMounted) return;
          entries.forEach(function (entry) {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
              var idx = parseInt(entry.target.dataset.idx, 10);
              if (!isNaN(idx) && idx !== currentChapter) {
                goToChapter(idx);
              }
            }
          });
        },
        { root: storyScrollEl, threshold: 0.55 }
      );
      slideEls.forEach(function (s) {
        observer.observe(s);
      });
    }
  }

  function goToChapter(idx) {
    if (!chapters.length) return;
    currentChapter = clamp(idx, 0, chapters.length - 1);
    var ch = chapters[currentChapter];
    if (chapterStampEl) {
      chapterStampEl.textContent = ch.stamp || "✦ CHAPTER";
    }

    slideEls.forEach(function (s, i) {
      s.classList.toggle("is-active", i === currentChapter);
    });
    railDotEls.forEach(function (d, i) {
      d.classList.toggle("active", i === currentChapter);
    });

    slideVideos.forEach(function (v, i) {
      if (v && i !== currentChapter) {
        try {
          v.pause();
        } catch (_) {}
      }
    });

    if (currentChapter > 0 && !userScrolled && scrollCueEl) {
      userScrolled = true;
      scrollCueEl.classList.remove("is-visible");
      scrollCueEl.classList.add("is-hidden");
    }

    buildParticlesForChapter(currentChapter);

    if (storyScrollEl && slideEls[currentChapter]) {
      var targetTop = slideEls[currentChapter].offsetTop;
      if (Math.abs(storyScrollEl.scrollTop - targetTop) > 40) {
        storyScrollEl.scrollTo({ top: targetTop, behavior: "auto" });
      }
    }

    if (isMounted && callbacks && typeof callbacks.onChapterActive === "function") {
      callbacks.onChapterActive(ch, currentChapter);
    }
  }

  function resize() {
    if (!canvas || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, width < 760 ? 2 : 1.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildAmbientEnvironment();
    buildParticlesForChapter(currentChapter);
  }

  function bindEventsOnce() {
    if (eventsBound) return;
    eventsBound = true;

    window.addEventListener("resize", function () {
      if (isMounted) resize();
    });
    window.addEventListener("pointermove", function (e) {
      if (!isMounted) return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    });
    window.addEventListener("pointerleave", function () {
      pointer.active = false;
    });
  }

  function init(el, manifest, cb) {
    containerEl = el;
    callbacks = cb || {};
    chapters = (manifest && manifest.nightChapters) || [];
    manifestSongs = (manifest && manifest.songs) || {};

    canvas = containerEl.querySelector("#storyCanvas");
    ctx = canvas ? canvas.getContext("2d", { alpha: false }) : null;
    chapterStampEl = containerEl.querySelector("#chapterStamp");
    storyScrollEl = containerEl.querySelector("#storyScroll");
    progressRailEl = containerEl.querySelector("#progressRail");
    scrollCueEl = containerEl.querySelector("#scrollCue");

    if (!sprites) sprites = createSprites();
    if (!moonSprite) moonSprite = createHalfMoonSprite();

    buildSlidesAndRail();
    bindEventsOnce();

    if (!portraitImg && window.RIDDHU_PORTRAIT_DATA_URL) {
      var img = new Image();
      img.onload = function () {
        portraitImg = img;
        if (isMounted && currentChapter === chapters.length - 1) {
          buildParticlesForChapter(currentChapter);
        }
      };
      img.src = window.RIDDHU_PORTRAIT_DATA_URL;
    }
  }

  function mount() {
    if (isMounted) return;
    isMounted = true;
    resize();
    if (scrollCueEl && !userScrolled) {
      scrollCueEl.classList.add("is-visible");
    }
    if (chapters[currentChapter] && callbacks && typeof callbacks.onChapterActive === "function") {
      callbacks.onChapterActive(chapters[currentChapter], currentChapter);
    }
    lastFrameTime = 0;
    rafId = requestAnimationFrame(animate);
  }

  function unmount() {
    isMounted = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    slideVideos.forEach(function (v) {
      if (v) {
        try {
          v.pause();
        } catch (_) {}
      }
    });
  }

  ns.NightMode = {
    init: init,
    mount: mount,
    unmount: unmount,
    goToChapter: goToChapter,
    getActiveChapter: function () {
      return chapters[currentChapter] || null;
    },
    setSongPlaying: function (playing) {
      songChipEls.forEach(function (chip, idx) {
        if (chip) chip.classList.toggle("is-playing", Boolean(playing && idx === currentChapter));
      });
    },
  };
})(window.RiddhuApp = window.RiddhuApp || {});
