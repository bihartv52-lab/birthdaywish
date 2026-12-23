/**
 * ============================================================================
 * Gallery — Bespoke Home Page Art Gallery, Editorial Hero, Countdown & Lightbox
 * ============================================================================
 * - Offline-safe (file:// & http://) classic IIFE module under window.RiddhuApp.Gallery
 * - Dynamically renders every photo in window.RiddhuManifest.galleryPhotos
 * - Mathematically exact upright rotation for 90 / 180 / 270 deg photos
 * - Dynamic era filters derived from manifest + Museum / Polaroid layout toggle
 * - Personal romantic note ("From Your Saitan") on every frame & in Lightbox
 * - Full-screen keyboard-accessible Lightbox (ArrowLeft / ArrowRight / Escape)
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var containerRef = null;
  var manifestRef = null;
  var callbacksRef = {};
  var photos = [];
  var filteredPhotos = [];
  var activeEra = "All";
  var layoutMode = "museum"; // museum | polaroid
  var lightboxIndex = -1;
  var lastFocusedEl = null;
  var countdownTimer = null;
  var revealObserver = null;
  var keyBound = false;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeAttrUrl(url) {
    return escapeHtml(url || "").replace(/ /g, "%20");
  }

  function parseAspectRatio(photo) {
    var rot = Number(photo.rotateDeg) || 0;
    var w = Number(photo.width) || 4;
    var h = Number(photo.height) || 3;
    var dispW = rot === 90 || rot === 270 ? h : w;
    var dispH = rot === 90 || rot === 270 ? w : h;
    if (dispW > 0 && dispH > 0) {
      return { w: dispW, h: dispH, ratio: dispW / dispH };
    }
    if (photo.aspect && String(photo.aspect).indexOf(":") > 0) {
      var parts = String(photo.aspect).split(":");
      var pw = Number(parts[0]) || 4;
      var ph = Number(parts[1]) || 3;
      return { w: pw, h: ph, ratio: pw / ph };
    }
    return { w: 4, h: 3, ratio: 4 / 3 };
  }

  /**
   * Computes inline style strings for a frame container + <img> so rotated
   * images (90/270 deg) render strictly upright edge-to-edge with zero overflow.
   */
  function getOrientedImgStyles(photo, cardMode) {
    var rot = ((Number(photo.rotateDeg) || 0) % 360 + 360) % 360;
    var rawW = Number(photo.width) || 4;
    var rawH = Number(photo.height) || 3;
    var focal = escapeHtml(photo.focal || "50% 38%");

    if (rot === 90 || rot === 270) {
      var dispRatio = rawH / rawW; // e.g., 1280/720 = 1.7778
      var frameAspect = cardMode
        ? rawH + " / " + rawW
        : rawH + " / " + rawW;
      var wPct = ((rawW / rawH) * 100).toFixed(4);
      var hPct = ((rawH / rawW) * 100).toFixed(4);
      return {
        stageAspect: frameAspect,
        isRotated: true,
        imgClass: "gallery-img is-rotated",
        imgStyle:
          "position:absolute;top:50%;left:50%;" +
          "width:" + wPct + "%;height:" + hPct + "%;" +
          "max-width:none;max-height:none;" +
          "object-fit:cover;object-position:" + focal + ";" +
          "transform:translate(-50%,-50%) rotate(" + rot + "deg);",
        ratio: dispRatio,
      };
    }

    var natural = parseAspectRatio(photo);
    // For gallery cards, softly clamp extreme tall 9:16 frames to 3/4 so mixed grids harmonize
    var cardAspect = natural.w + " / " + natural.h;
    if (cardMode && natural.ratio < 0.7) {
      cardAspect = "3 / 4";
    }
    var transformRule = rot === 180 ? "transform:rotate(180deg);" : "";

    return {
      stageAspect: cardAspect,
      isRotated: rot !== 0,
      imgClass: "gallery-img" + (rot !== 0 ? " is-rotated" : ""),
      imgStyle:
        "width:100%;height:100%;object-fit:cover;object-position:" +
        focal + ";" + transformRule,
      ratio: natural.ratio,
    };
  }

  function findPhotoByFilename(filename) {
    for (var i = 0; i < photos.length; i++) {
      if (photos[i].filename === filename) return { photo: photos[i], index: i };
    }
    return photos[0] ? { photo: photos[0], index: 0 } : null;
  }

  function getUniqueEras() {
    var seen = { All: true };
    var list = ["All"];
    photos.forEach(function (p) {
      var era = String(p.era || "Memories").trim();
      if (era && !seen[era]) {
        seen[era] = true;
        list.push(era);
      }
    });
    return list;
  }

  function buildCountdownText() {
    var bdayStr = (manifestRef && manifestRef.birthdayDate) || "2026-12-24";
    var target = new Date(bdayStr + "T00:00:00+05:30").getTime();
    var now = Date.now();
    var diff = target - now;
    var endOfDay = target + 24 * 3600 * 1000;

    if (now >= target && now < endOfDay) {
      return {
        isToday: true,
        label: "Today is 24 Dec 2026 — Happy 19th Birthday, My Love! ♥",
        cells: [],
      };
    }
    if (now >= endOfDay) {
      return {
        isToday: true,
        label: "Celebrating Chapter 19 — Every Day Since 24 Dec 2026 ♥",
        cells: [],
      };
    }

    var totalSec = Math.max(0, Math.floor(diff / 1000));
    var days = Math.floor(totalSec / 86400);
    var hrs = Math.floor((totalSec % 86400) / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    return {
      isToday: false,
      label: "Countdown to Chapter 19 · 24 Dec 2026",
      cells: [
        { val: days, unit: "Days" },
        { val: hrs < 10 ? "0" + hrs : String(hrs), unit: "Hrs" },
        { val: mins < 10 ? "0" + mins : String(mins), unit: "Min" },
        { val: secs < 10 ? "0" + secs : String(secs), unit: "Sec" },
      ],
    };
  }

  function updateCountdownDom() {
    var box = document.getElementById("birthdayCountdown");
    if (!box) return;
    var info = buildCountdownText();
    if (info.isToday) {
      box.innerHTML =
        '<div class="countdown-today">' + escapeHtml(info.label) + "</div>";
      return;
    }
    box.innerHTML =
      '<div class="countdown-label">' + escapeHtml(info.label) + "</div>" +
      '<div class="countdown-grid">' +
      info.cells
        .map(function (c) {
          return (
            '<div class="countdown-cell">' +
            '<span class="countdown-val">' + escapeHtml(c.val) + "</span>" +
            '<span class="countdown-unit">' + escapeHtml(c.unit) + "</span>" +
            "</div>"
          );
        })
        .join("") +
      "</div>";
  }

  function renderHero(heroMount) {
    if (!heroMount) return;
    var name = (manifestRef && manifestRef.recipientName) || "Riddhu";
    var sender = (manifestRef && manifestRef.senderName) || "Your Saitan";
    var dedication =
      (manifestRef && manifestRef.heroDedication) ||
      "Every photo here holds a piece of why I adore you. Welcome to your 19th birthday keepsake — made with code, warmth, and all my heart.";
    var songCount = manifestRef && manifestRef.songs ? Object.keys(manifestRef.songs).length : 8;
    var chapterCount =
      manifestRef && manifestRef.dayChapters ? manifestRef.dayChapters.length : 7;

    var featMain = findPhotoByFilename("photo_2026-12-23_13-24-51.jpg");
    var featBaby = findPhotoByFilename("photo_2026-12-23_13-23-15.jpg");
    var featSaree = findPhotoByFilename("photo_2026-12-23_13-24-43.jpg");

    var triptychHtml = "";
    if (featMain) {
      triptychHtml =
        '<div class="hero-triptych" aria-label="Featured portraits of ' + escapeHtml(name) + '">' +
        '  <button type="button" class="hero-frame hero-frame-main" data-hero-photo-idx="' + featMain.index + '" aria-label="Open ' + escapeHtml(featMain.photo.title) + '">' +
        '    <img src="' + safeAttrUrl(featMain.photo.src) + '" alt="' + escapeHtml(featMain.photo.title) + '" style="object-position:' + escapeHtml(featMain.photo.focal || "55% 36%") + ';" />' +
        '    <span class="hero-frame-caption">Dhoop Wali Madam · 19</span>' +
        "  </button>" +
        (featBaby
          ? '  <button type="button" class="hero-frame hero-frame-top" data-hero-photo-idx="' + featBaby.index + '" aria-label="Open ' + escapeHtml(featBaby.photo.title) + '">' +
            '    <img src="' + safeAttrUrl(featBaby.photo.src) + '" alt="' + escapeHtml(featBaby.photo.title) + '" style="object-position:' + escapeHtml(featBaby.photo.focal || "50% 35%") + ';" />' +
            '    <span class="hero-mini-tag">Chhoti Riddhu</span>' +
            "  </button>"
          : "") +
        (featSaree
          ? '  <button type="button" class="hero-frame hero-frame-bottom" data-hero-photo-idx="' + featSaree.index + '" aria-label="Open ' + escapeHtml(featSaree.photo.title) + '">' +
            '    <img src="' + safeAttrUrl(featSaree.photo.src) + '" alt="' + escapeHtml(featSaree.photo.title) + '" style="object-position:' + escapeHtml(featSaree.photo.focal || "56% 34%") + ';" />' +
            '    <span class="hero-mini-tag">Laal Saree ♥</span>' +
            "  </button>"
          : "") +
        '  <div class="hero-seal" aria-hidden="true"><span>19</span><small>DEC 24</small></div>' +
        "</div>";
    }

    heroMount.innerHTML =
      '<div class="home-hero">' +
      '  <div class="home-hero-aurora" aria-hidden="true"></div>' +
      '  <div class="home-hero-grid">' +
      '    <div class="home-hero-copy">' +
      '      <span class="home-eyebrow"><span aria-hidden="true">✦</span> 24 Dec 2026 · 19th Birthday Keepsake</span>' +
      '      <h1 class="home-title">Happy 19th Birthday, <span class="home-title-accent">' + escapeHtml(name) + "</span></h1>" +
      '      <blockquote class="home-dedication">' +
      "        <p>“" + escapeHtml(dedication) + "”</p>" +
      "        <cite>— Written for you by " + escapeHtml(sender) + " ♥</cite>" +
      "      </blockquote>" +
      '      <div id="birthdayCountdown" class="birthday-countdown" aria-live="polite"></div>' +
      '      <div class="home-cta-row">' +
      '        <button type="button" class="cta-btn cta-btn-day" data-gallery-nav="day">Open Day Story <span aria-hidden="true">☀</span></button>' +
      '        <button type="button" class="cta-btn cta-btn-night" data-gallery-nav="night">Night Diamonds <span aria-hidden="true">✦</span></button>' +
      '        <button type="button" class="cta-btn cta-btn-ghost" data-gallery-scroll="album">Her Music Album <span aria-hidden="true">♪</span></button>' +
      '        <button type="button" class="cta-btn cta-btn-ghost" data-gallery-scroll="gallery">Browse Gallery <span aria-hidden="true">↓</span></button>' +
      "      </div>" +
      '      <div class="home-stats-strip">' +
      '        <div class="home-stat"><strong>' + photos.length + '</strong><span>Curated Frames</span></div>' +
      '        <div class="home-stat"><strong>' + chapterCount + '</strong><span>Story Chapters</span></div>' +
      '        <div class="home-stat"><strong>' + songCount + '</strong><span>Bollywood Tracks</span></div>' +
      '        <div class="home-stat"><strong>19</strong><span>Reasons I Love You</span></div>' +
      "      </div>" +
      "    </div>" +
      triptychHtml +
      "  </div>" +
      "</div>";

    updateCountdownDom();
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(updateCountdownDom, 1000);

    heroMount.querySelectorAll("[data-gallery-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (callbacksRef && typeof callbacksRef.onNavigate === "function") {
          callbacksRef.onNavigate(btn.getAttribute("data-gallery-nav"));
        }
      });
    });

    var scrollBtn = heroMount.querySelector("[data-gallery-scroll='gallery']");
    if (scrollBtn) {
      scrollBtn.addEventListener("click", function () {
        var target = document.getElementById("galleryControlsMount");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    var albumBtn = heroMount.querySelector("[data-gallery-scroll='album']");
    if (albumBtn) {
      albumBtn.addEventListener("click", function () {
        var target = document.getElementById("homeAlbumMount");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    heroMount.querySelectorAll("[data-hero-photo-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-hero-photo-idx"), 10);
        if (!isNaN(idx)) openLightboxByPhotoIndex(idx);
      });
    });
  }

  function renderControls(controlsMount) {
    if (!controlsMount) return;
    var eras = getUniqueEras();
    var eraPills = eras
      .map(function (era) {
        var active = era === activeEra;
        var count =
          era === "All"
            ? photos.length
            : photos.filter(function (p) {
                return (p.era || "Memories") === era;
              }).length;
        return (
          '<button type="button" class="era-pill' +
          (active ? " is-active" : "") +
          '" data-era="' +
          escapeHtml(era) +
          '" aria-pressed="' +
          (active ? "true" : "false") +
          '">' +
          escapeHtml(era) +
          ' <span class="era-count">' +
          count +
          "</span></button>"
        );
      })
      .join("");

    controlsMount.innerHTML =
      '<div class="gallery-section-head">' +
      '  <div>' +
      '    <span class="section-eyebrow">The Memory Exhibition</span>' +
      '    <h2 class="section-heading">Our Favourite Frames of You</h2>' +
      '    <p class="section-sub">Click any photograph to view it full-screen with my note for you.</p>' +
      "  </div>" +
      '  <div class="gallery-view-toggle" role="group" aria-label="Gallery layout style">' +
      '    <button type="button" class="layout-btn' + (layoutMode === "museum" ? " is-active" : "") + '" data-layout="museum" aria-pressed="' + (layoutMode === "museum" ? "true" : "false") + '">Museum</button>' +
      '    <button type="button" class="layout-btn' + (layoutMode === "polaroid" ? " is-active" : "") + '" data-layout="polaroid" aria-pressed="' + (layoutMode === "polaroid" ? "true" : "false") + '">Polaroid</button>' +
      "  </div>" +
      "</div>" +
      '<div class="gallery-filter-bar">' +
      '  <div class="era-pills" role="group" aria-label="Filter photos by era">' +
      eraPills +
      "  </div>" +
      '  <span id="galleryFilterCount" class="gallery-filter-count">Showing ' +
      filteredPhotos.length + " of " + photos.length + " memories</span>" +
      "</div>";

    controlsMount.querySelectorAll(".era-pill[data-era]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        filterByEra(btn.getAttribute("data-era") || "All");
      });
    });

    controlsMount.querySelectorAll(".layout-btn[data-layout]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        layoutMode = btn.getAttribute("data-layout") === "polaroid" ? "polaroid" : "museum";
        controlsMount.querySelectorAll(".layout-btn").forEach(function (b) {
          var isAct = b.getAttribute("data-layout") === layoutMode;
          b.classList.toggle("is-active", isAct);
          b.setAttribute("aria-pressed", isAct ? "true" : "false");
        });
        var grid = document.getElementById("galleryGrid");
        if (grid) grid.classList.toggle("is-polaroid", layoutMode === "polaroid");
      });
    });
  }

  function observeGalleryCards(gridEl) {
    if (!gridEl) return;
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    var cards = gridEl.querySelectorAll(".gallery-card");
    if (!("IntersectionObserver" in window)) {
      cards.forEach(function (c) {
        c.classList.add("is-revealed");
      });
      return;
    }
    revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    cards.forEach(function (c) {
      revealObserver.observe(c);
    });
    // Guarantee cards already near viewport never get stuck hidden
    setTimeout(function () {
      cards.forEach(function (c) {
        c.classList.add("is-revealed");
      });
    }, 900);
  }

  function renderGrid(gridMount) {
    if (!gridMount) return;
    var countEl = document.getElementById("galleryFilterCount");
    if (countEl) {
      countEl.textContent =
        "Showing " + filteredPhotos.length + " of " + photos.length + " memories";
    }

    var tilts = [-1.6, 1.2, -0.9, 1.8, -1.3, 0.8, -1.5, 1.1];
    var cardsHtml = filteredPhotos
      .map(function (entry, visIdx) {
        var photo = entry.photo;
        var globalIdx = entry.globalIdx;
        var styled = getOrientedImgStyles(photo, true);
        var isWide = styled.ratio >= 1.5;
        var numLabel = globalIdx + 1 < 10 ? "0" + (globalIdx + 1) : String(globalIdx + 1);
        var tiltDeg = tilts[visIdx % tilts.length];
        var noteHtml = photo.hisNote
          ? '<p class="gallery-his-note"><span class="his-note-tag">For you:</span> “' +
            escapeHtml(photo.hisNote) +
            "”</p>"
          : "";

        return (
          '<article class="gallery-card' +
          (isWide ? " is-wide" : "") +
          (styled.isRotated ? " is-rotated-frame" : "") +
          '" data-photo-id="' + escapeHtml(photo.id) +
          '" data-photo-idx="' + globalIdx +
          '" data-era="' + escapeHtml(photo.era || "Memories") +
          '" style="--card-tilt:' + tiltDeg + "deg;--reveal-delay:" + Math.min(visIdx * 55, 350) + 'ms;">' +
          '  <span class="polaroid-tape" aria-hidden="true"></span>' +
          '  <button type="button" class="gallery-card-trigger" data-open-lightbox="' + globalIdx + '" aria-label="View ' + escapeHtml(photo.title) + ' full screen">' +
          '    <div class="gallery-frame-wrap">' +
          '      <div class="gallery-frame-stage" style="aspect-ratio:' + styled.stageAspect + ';">' +
          '        <img class="' + styled.imgClass + '" src="' + safeAttrUrl(photo.src) + '" alt="' + escapeHtml(photo.title) + '" loading="eager" decoding="async" style="' + styled.imgStyle + '" />' +
          '        <div class="gallery-frame-sheen" aria-hidden="true"></div>' +
          '        <span class="gallery-expand-chip" aria-hidden="true">View ↗</span>' +
          "      </div>" +
          "    </div>" +
          '    <div class="gallery-card-meta">' +
          '      <div class="gallery-meta-top">' +
          '        <span class="gallery-era-badge">' + escapeHtml(photo.era || "Memories") + "</span>" +
          '        <span class="gallery-num">No. ' + numLabel + "</span>" +
          "      </div>" +
          '      <h3 class="gallery-card-title">' + escapeHtml(photo.title) + "</h3>" +
          '      <p class="gallery-card-caption">' + escapeHtml(photo.caption) + "</p>" +
          noteHtml +
          "    </div>" +
          "  </button>" +
          "</article>"
        );
      })
      .join("");

    var emptyHtml =
      '<div class="gallery-empty">No photos found in this collection yet.</div>';

    var footerPortalHtml =
      '<div class="home-expansion-note">' +
      '  <span aria-hidden="true">✦</span> Aur bhi bohot saari photos aane wali hain — ye bas shuruaat hai, aapki yaadein yahin jama hoti rahengi ♥' +
      "</div>" +
      '<div class="home-portal-band">' +
      '  <div class="home-portal-copy">' +
      '    <span class="home-eyebrow">Aage Chalte Hain</span>' +
      '    <h2>Ab Saari Yaadein Ek Saath Dekhein?</h2>' +
      '    <p>Haa, aaram se neeche scroll karke hamari poori kahani dekho — 21 Oct se lekar aapke 19th birthday cake, letter aur 19 chhote messages tak. Ya phir Night Diamonds mein taaron ke beech apna portrait dekho.</p>' +
      "  </div>" +
      '  <div class="home-portal-actions">' +
      '    <button type="button" class="cta-btn cta-btn-day" data-portal-nav="day">Open Day Story <span aria-hidden="true">☀</span></button>' +
      '    <button type="button" class="cta-btn cta-btn-night" data-portal-nav="night">Open Night Diamonds <span aria-hidden="true">✦</span></button>' +
      "  </div>" +
      "</div>";

    gridMount.innerHTML =
      '<div id="galleryGrid" class="gallery-grid' +
      (layoutMode === "polaroid" ? " is-polaroid" : "") +
      '">' +
      (filteredPhotos.length > 0 ? cardsHtml : emptyHtml) +
      "</div>" +
      footerPortalHtml;

    gridMount.querySelectorAll("[data-open-lightbox]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-open-lightbox"), 10);
        if (!isNaN(idx)) openLightboxByPhotoIndex(idx);
      });
    });

    gridMount.querySelectorAll("[data-portal-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (callbacksRef && typeof callbacksRef.onNavigate === "function") {
          callbacksRef.onNavigate(btn.getAttribute("data-portal-nav"));
        }
      });
    });

    observeGalleryCards(document.getElementById("galleryGrid"));
  }

  function filterByEra(era) {
    activeEra = era || "All";
    filteredPhotos = [];
    photos.forEach(function (p, idx) {
      if (activeEra === "All" || (p.era || "Memories") === activeEra) {
        filteredPhotos.push({ photo: p, globalIdx: idx });
      }
    });

    var controlsMount = containerRef && containerRef.querySelector("#galleryControlsMount");
    if (controlsMount) {
      controlsMount.querySelectorAll(".era-pill[data-era]").forEach(function (btn) {
        var isAct = btn.getAttribute("data-era") === activeEra;
        btn.classList.toggle("is-active", isAct);
        btn.setAttribute("aria-pressed", isAct ? "true" : "false");
      });
    }

    var gridMount = containerRef && containerRef.querySelector("#galleryGridMount");
    if (gridMount) renderGrid(gridMount);
  }

  function openLightboxByPhotoIndex(globalIdx) {
    if (!photos.length) return;
    var wrapped = ((globalIdx % photos.length) + photos.length) % photos.length;
    lightboxIndex = wrapped;
    var box = document.getElementById("galleryLightbox");
    if (!box) return;

    if (box.hidden) {
      lastFocusedEl = document.activeElement;
    }
    box.hidden = false;
    document.body.classList.add("lightbox-open");
    renderLightboxContent(box);
    var closeBtn = box.querySelector("#lightboxCloseBtn");
    if (closeBtn) {
      try {
        closeBtn.focus();
      } catch (_) {}
    }
  }

  function renderLightboxContent(box) {
    var photo = photos[lightboxIndex];
    if (!photo) return;
    var styled = getOrientedImgStyles(photo, false);
    var nat = parseAspectRatio(photo);
    // Compute crisp upright visual stage bounded by viewport
    var vw = Math.max(280, window.innerWidth - 64);
    var vh = Math.max(220, Math.min(window.innerHeight * 0.62, 620));
    var boxW = vw;
    var boxH = boxW / nat.ratio;
    if (boxH > vh) {
      boxH = vh;
      boxW = boxH * nat.ratio;
    }
    boxW = Math.round(Math.min(boxW, 920));
    boxH = Math.round(boxW / nat.ratio);

    var noteHtml = photo.hisNote
      ? '<p class="lightbox-his-note"><strong>From ' +
        escapeHtml((manifestRef && manifestRef.senderName) || "Your Saitan") +
        ":</strong> “" + escapeHtml(photo.hisNote) + "”</p>"
      : "";

    box.innerHTML =
      '<div class="lightbox-backdrop" data-lightbox-close="true"></div>' +
      '<div class="lightbox-dialog" role="document">' +
      '  <button type="button" id="lightboxCloseBtn" class="lightbox-close" data-lightbox-close="true" aria-label="Close photo viewer">×</button>' +
      '  <button type="button" id="lightboxPrevBtn" class="lightbox-nav lightbox-prev" aria-label="Previous photo">‹</button>' +
      '  <button type="button" id="lightboxNextBtn" class="lightbox-nav lightbox-next" aria-label="Next photo">›</button>' +
      '  <div class="lightbox-stage-shell">' +
      '    <div class="lightbox-stage" style="width:' + boxW + "px;height:" + boxH + 'px;">' +
      '      <img class="' + styled.imgClass + '" src="' + safeAttrUrl(photo.src) + '" alt="' + escapeHtml(photo.title) + '" style="' + styled.imgStyle + '" />' +
      "    </div>" +
      "  </div>" +
      '  <div class="lightbox-caption-bar">' +
      '    <div class="lightbox-meta-row">' +
      '      <span class="gallery-era-badge">' + escapeHtml(photo.era || "Memories") + "</span>" +
      '      <span id="lightboxCounter" class="lightbox-counter">' + (lightboxIndex + 1) + " / " + photos.length + "</span>" +
      "    </div>" +
      '    <h3 id="lightboxTitle" class="lightbox-title">' + escapeHtml(photo.title) + "</h3>" +
      '    <p id="lightboxCaption" class="lightbox-caption">' + escapeHtml(photo.caption) + "</p>" +
      noteHtml +
      "  </div>" +
      "</div>";

    box.querySelectorAll("[data-lightbox-close='true']").forEach(function (el) {
      el.addEventListener("click", closeLightbox);
    });
    var prevBtn = box.querySelector("#lightboxPrevBtn");
    var nextBtn = box.querySelector("#lightboxNextBtn");
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        openLightboxByPhotoIndex(lightboxIndex - 1);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        openLightboxByPhotoIndex(lightboxIndex + 1);
      });
    }
  }

  function closeLightbox() {
    var box = document.getElementById("galleryLightbox");
    if (!box || box.hidden) return;
    box.hidden = true;
    box.innerHTML = "";
    lightboxIndex = -1;
    document.body.classList.remove("lightbox-open");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      try {
        lastFocusedEl.focus();
      } catch (_) {}
      lastFocusedEl = null;
    }
  }

  function bindGlobalKeys() {
    if (keyBound) return;
    keyBound = true;
    document.addEventListener("keydown", function (e) {
      var box = document.getElementById("galleryLightbox");
      if (!box || box.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        openLightboxByPhotoIndex(lightboxIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        openLightboxByPhotoIndex(lightboxIndex - 1);
      }
    });
    window.addEventListener("resize", function () {
      var box = document.getElementById("galleryLightbox");
      if (box && !box.hidden && lightboxIndex >= 0) {
        renderLightboxContent(box);
      }
    });
  }

  function initSectionAudioObserver() {
    if (!("IntersectionObserver" in window)) return;
    var heroEl = document.getElementById("homeHeroMount");
    var gridEl = document.getElementById("galleryGridMount");
    if (!heroEl || !gridEl) return;
    var heroVis = true;
    var gridVis = false;
    var lastSong = "home-gallery";
    var secObs = new IntersectionObserver(
      function (entries) {
        if (document.documentElement.getAttribute("data-view") !== "home") return;
        entries.forEach(function (entry) {
          if (entry.target.id === "homeHeroMount") heroVis = entry.isIntersecting;
          if (entry.target.id === "galleryGridMount") gridVis = entry.isIntersecting;
        });
        var desired = gridVis && !heroVis ? "home-exhibition" : "home-gallery";
        if (desired !== lastSong && callbacksRef && typeof callbacksRef.onSectionChange === "function") {
          lastSong = desired;
          callbacksRef.onSectionChange(desired);
        }
      },
      { threshold: 0.15 }
    );
    secObs.observe(heroEl);
    secObs.observe(gridEl);
  }

  function init(containerEl, manifest, callbacks) {
    if (!containerEl) return;
    containerRef = containerEl;
    manifestRef = manifest || {};
    callbacksRef = callbacks || {};
    photos = Array.isArray(manifestRef.galleryPhotos) ? manifestRef.galleryPhotos.slice() : [];
    activeEra = "All";
    filteredPhotos = photos.map(function (p, idx) {
      return { photo: p, globalIdx: idx };
    });

    var heroMount = containerEl.querySelector("#homeHeroMount") || containerEl;
    var controlsMount = containerEl.querySelector("#galleryControlsMount");
    var gridMount = containerEl.querySelector("#galleryGridMount");

    renderHero(heroMount);
    renderControls(controlsMount);
    renderGrid(gridMount);
    bindGlobalKeys();
    initSectionAudioObserver();
  }

  ns.Gallery = {
    init: init,
    filterByEra: filterByEra,
    openLightbox: openLightboxByPhotoIndex,
    closeLightbox: closeLightbox,
    getPhotos: function () {
      return photos.slice();
    },
  };
})(window.RiddhuApp = window.RiddhuApp || {});
