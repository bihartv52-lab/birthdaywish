/**
 * ============================================================================
 * DayMode — Ultra-Smooth Scrollable Love Story, Custom Scenes & 19th Surprises
 * ============================================================================
 * - Zero scroll-snap locks, zero mandatory "Next / Next" step gating
 * - Ambient floating canvas (petals, sunlight bokeh, sparkles, confetti bursts)
 * - 7 bespoke multi-layered animated inline-SVG chapters preserving every R2
 *   date, timestamp, quote & real uploaded photo + heartfelt lines from Saitan
 * - Interactive surprises: Smartwatch toggle, Dec 15 Like Fix, Soulmates Orbit,
 *   Earpod Soundwave, 3:06 AM Fireworks, Wish Lanterns, 19th Birthday Cake &
 *   Candle Blow-Out, Ribboned Gift Box, Wax-Sealed Love Letter & 19 Flip Cards
 * - 100% offline-ready (file:// & http://) classic IIFE module
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var containerEl = null;
  var mountEl = null;
  var manifestRef = {};
  var chapters = [];
  var songsMap = {};
  var galleryByName = {};
  var callbacks = {};

  var mounted = false;
  var activeChapterIdx = 0;
  var chapterObserver = null;
  var revealObserver = null;
  var scrollBound = false;

  // Ambient Canvas state
  var ambCanvas = null;
  var ambCtx = null;
  var ambRaf = null;
  var ambW = window.innerWidth;
  var ambH = window.innerHeight;
  var ambLast = 0;
  var petals = [];
  var bokeh = [];
  var bursts = [];

  // Interactive surprise states
  var watchMode = "10:35";
  var dec15Liked = false;
  var soulmatesPulled = false;
  var cakeBlown = false;
  var giftOpened = false;
  var letterOpened = false;
  var lanternCount = 0;
  var allReasonsFlipped = false;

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

  function formatMmSs(sec) {
    var n = Math.max(0, Math.floor(Number(sec) || 0));
    var m = Math.floor(n / 60);
    var s = n % 60;
    return m + ":" + (s < 10 ? "0" + s : String(s));
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function photoPolaroidHtml(filename, extraCaption, tiltDeg) {
    var p = galleryByName[filename];
    if (!p) return "";
    var rot = ((Number(p.rotateDeg) || 0) % 360 + 360) % 360;
    var rawW = Number(p.width) || 4;
    var rawH = Number(p.height) || 3;
    var focal = escapeHtml(p.focal || "50% 38%");
    var stageAspect = "4 / 5";
    var imgStyle =
      "width:100%;height:100%;object-fit:cover;object-position:" + focal + ";";

    if (rot === 90 || rot === 270) {
      stageAspect = rawH + " / " + rawW;
      imgStyle =
        "position:absolute;top:50%;left:50%;" +
        "width:" + ((rawW / rawH) * 100).toFixed(4) + "%;" +
        "height:" + ((rawH / rawW) * 100).toFixed(4) + "%;" +
        "max-width:none;max-height:none;object-fit:cover;" +
        "object-position:" + focal + ";" +
        "transform:translate(-50%,-50%) rotate(" + rot + "deg);";
    } else if (rawW > rawH) {
      stageAspect = rawW + " / " + rawH;
    }

    return (
      '<figure class="day-polaroid" style="--p-tilt:' + (tiltDeg || 0) + 'deg;">' +
      '  <span class="polaroid-pin" aria-hidden="true"></span>' +
      '  <div class="day-polaroid-stage" style="aspect-ratio:' + stageAspect + ';">' +
      '    <img src="' + safeAttrUrl(p.src) + '" alt="' + escapeHtml(p.title) + '" loading="eager" style="' + imgStyle + '" />' +
      "  </div>" +
      '  <figcaption>' + escapeHtml(extraCaption || p.title) + "</figcaption>" +
      "</figure>"
    );
  }

  /* ------------------------------------------------------------------------
     Custom Multi-Layered Animated SVG Scenes for All 7 Story Chapters
     ------------------------------------------------------------------------ */
  function buildSceneHtml(ch) {
    var s = ch.scene;

    if (s === "first_call") {
      return (
        '<div class="scene-box scene-golden">' +
        '  <div class="scene-sunrays" aria-hidden="true"></div>' +
        '  <div class="scene-split-row">' +
        '    <svg class="scene-svg scene-watch-svg" viewBox="0 0 320 230" role="img" aria-label="Yellow kurta and smartwatch showing 10:35 turning to 11:47">' +
        '      <defs>' +
        '        <linearGradient id="kurtaGrad" x1="0" y1="0" x2="1" y2="1">' +
        '          <stop offset="0%" stop-color="#fde047"/>' +
        '          <stop offset="100%" stop-color="#f59e0b"/>' +
        '        </linearGradient>' +
        '        <linearGradient id="watchGrad" x1="0" y1="0" x2="0" y2="1">' +
        '          <stop offset="0%" stop-color="#1e1b2e"/>' +
        '          <stop offset="100%" stop-color="#312e81"/>' +
        '        </linearGradient>' +
        '      </defs>' +
        '      <rect x="20" y="24" width="132" height="176" rx="22" fill="#fffbeb" stroke="#f59e0b" stroke-width="3"/>' +
        '      <circle cx="86" cy="86" r="24" fill="#fde68a"/>' +
        '      <path d="M40 198 Q46 128 86 122 Q126 128 132 198 Z" fill="url(#kurtaGrad)"/>' +
        '      <path d="M74 124 L86 148 L98 124" fill="none" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>' +
        '      <circle cx="42" cy="46" r="6" fill="#22c55e" class="svg-pulse-dot"/>' +
        '      <text x="54" y="50" font-size="10" fill="#78350f" font-weight="700">VIDEO CALL</text>' +
        '      <g class="watch-group" transform="translate(178, 18)">' +
        '        <rect x="34" y="0" width="52" height="36" rx="10" fill="#475569"/>' +
        '        <rect x="34" y="156" width="52" height="36" rx="10" fill="#475569"/>' +
        '        <rect x="10" y="28" width="100" height="136" rx="28" fill="#0f172a" stroke="#fbbf24" stroke-width="4"/>' +
        '        <rect x="18" y="36" width="84" height="120" rx="22" fill="url(#watchGrad)"/>' +
        '        <text id="smartwatchTimeText" x="60" y="92" text-anchor="middle" font-size="25" font-weight="700" fill="#fde047">10:35</text>' +
        '        <text id="smartwatchSubText" x="60" y="116" text-anchor="middle" font-size="10" fill="#fef3c7">FIRST CALL</text>' +
        '        <text x="60" y="138" text-anchor="middle" font-size="11" fill="#fb7185">♥ Oct 21</text>' +
        '      </g>' +
        '      <path d="M150 112 Q168 100 186 112" fill="none" stroke="#d97706" stroke-width="2.5" stroke-dasharray="4 4"/>' +
        "    </svg>" +
        photoPolaroidHtml(
          ch.linkedPhoto,
          ch.linkedPhoto === "photo_2026-12-23_15-41-30.jpg"
            ? "21 Oct · Yellow kurta wala din"
            : "Before the universe brought us close",
          3
        ) +
        "  </div>" +
        '  <div class="scene-interact-row">' +
        '    <button type="button" id="watchToggleBtn" class="surprise-pill-btn">⌚ Check My Wrist: 10:35 → 11:47</button>' +
        '    <span id="watchCaptionHint" class="scene-hint-text">First sight after ladai — yellow kurta &amp; smartwatch</span>' +
        "  </div>" +
        "</div>"
      );
    }

    if (s === "dec15_post") {
      return (
        '<div class="scene-box scene-blush">' +
        '  <div class="scene-split-row">' +
        '    <div class="mock-post-card" id="dec15PostCard">' +
        '      <div class="mock-post-head">' +
        '        <span class="mock-avatar">R</span>' +
        '        <div><strong>riddhu.notes</strong><small>December 15 · Dedicated to you</small></div>' +
        '        <span class="mock-post-dots" aria-hidden="true">•••</span>' +
        "      </div>" +
        '      <div class="mock-post-art">' +
        '        <svg viewBox="0 0 260 150" aria-hidden="true">' +
        '          <defs><linearGradient id="postSky" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbcfe8"/><stop offset="100%" stop-color="#fce7f3"/></linearGradient></defs>' +
        '          <rect width="260" height="150" rx="12" fill="url(#postSky)"/>' +
        '          <circle cx="130" cy="64" r="24" fill="#be123c" opacity="0.2"/>' +
        '          <path d="M130 92 C110 74 96 62 108 48 C118 38 130 48 130 56 C130 48 142 38 152 48 C164 62 150 74 130 92 Z" fill="#f43f5e" opacity="0.88"/>' +
        '          <text x="130" y="124" text-anchor="middle" font-size="12" fill="#831843" font-weight="600">Dedicated just to you 🙂</text>' +
        "        </svg>" +
        "      </div>" +
        '      <div class="mock-post-actions">' +
        '        <button type="button" id="dec15LikeBtn" class="like-heart-btn" aria-pressed="false">' +
        '          <span id="dec15HeartIcon" aria-hidden="true">♡</span>' +
        '          <span id="dec15LikeLabel">0 likes — Fix my mistake</span>' +
        "        </button>" +
        "      </div>" +
        '      <div id="dec15ApologyMsg" class="mock-apology-note">Still waiting for Saitan to hit like...</div>' +
        "    </div>" +
        photoPolaroidHtml(ch.linkedPhoto, "Laal saree — nazar na lage ji ♥", -2.8) +
        "  </div>" +
        "</div>"
      );
    }

    if (s === "soulmates_ny") {
      return (
        '<div class="scene-box scene-lavender">' +
        '  <div class="scene-split-row">' +
        '    <svg id="soulmatesSvg" class="scene-svg soulmates-svg" viewBox="0 0 320 220" role="img" aria-label="Two glowing hearts coming together on Jan 1 at 1:26 AM">' +
        '      <defs>' +
        '        <radialGradient id="smGlow" cx="50%" cy="50%" r="50%">' +
        '          <stop offset="0%" stop-color="#f472b6" stop-opacity="0.46"/>' +
        '          <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>' +
        '        </radialGradient>' +
        '      </defs>' +
        '      <circle cx="160" cy="100" r="92" fill="url(#smGlow)"/>' +
        '      <text x="86" y="48" font-size="14" fill="#c084fc">✦</text>' +
        '      <text x="236" y="44" font-size="13" fill="#f472b6">✧</text>' +
        '      <text x="64" y="138" font-size="11" fill="#a78bfa">✦</text>' +
        '      <text x="258" y="134" font-size="12" fill="#fb7185">⋆</text>' +
        '      <g id="smHeartLeft" class="sm-heart-left">' +
        '        <path d="M118 126 C92 104 78 88 92 70 C104 56 118 68 118 78 C118 68 132 56 144 70 C158 88 144 104 118 126 Z" fill="#8b5cf6" opacity="0.9"/>' +
        '      </g>' +
        '      <g id="smHeartRight" class="sm-heart-right">' +
        '        <path d="M202 126 C176 104 162 88 176 70 C188 56 202 68 202 78 C202 68 216 56 228 70 C242 88 228 104 202 126 Z" fill="#ec4899" opacity="0.9"/>' +
        '      </g>' +
        '      <path d="M160 118 C144 104 136 92 144 82 C151 74 160 82 160 88 C160 82 169 74 176 82 C184 92 176 104 160 118 Z" fill="#fde047" class="svg-beat-heart"/>' +
        '      <text x="160" y="168" text-anchor="middle" font-size="12" font-weight="700" letter-spacing="2" fill="#4c1d95">JAN 1 · 1:26 AM</text>' +
        '      <text id="smStatusSvg" x="160" y="192" text-anchor="middle" font-size="11.5" fill="#7c3aed">Best Friends → “we are soulmates”</text>' +
        "    </svg>" +
        photoPolaroidHtml(ch.linkedPhoto, "Sabse soft aur pyaari", 2.6) +
        "  </div>" +
        '  <div class="scene-interact-row">' +
        '    <button type="button" id="soulmatesBtn" class="surprise-pill-btn">♥ Haa, Soulmates — Tap Karein</button>' +
        '    <span id="soulmatesHint" class="scene-hint-text">New Year raat ne sab kuch badal diya tha</span>' +
        "  </div>" +
        "</div>"
      );
    }

    if (s === "blue_earpod") {
      return (
        '<div class="scene-box scene-sky">' +
        '  <div class="scene-split-row">' +
        '    <svg id="earpodSvg" class="scene-svg" viewBox="0 0 330 230" role="img" aria-label="Insta video call on tablet with blue shirt and one earpod">' +
        '      <defs><linearGradient id="shirtBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient></defs>' +
        '      <rect x="18" y="34" width="184" height="132" rx="18" fill="#0f172a" stroke="#60a5fa" stroke-width="4"/>' +
        '      <rect x="28" y="44" width="164" height="112" rx="10" fill="#dbeafe"/>' +
        '      <circle cx="110" cy="86" r="22" fill="#93c5fd"/>' +
        '      <path d="M64 156 Q72 114 110 110 Q148 114 156 156 Z" fill="url(#shirtBlue)"/>' +
        '      <text x="110" y="60" text-anchor="middle" font-size="9" font-weight="700" fill="#1e3a8a">INSTA VIDEO · 1:07 AM</text>' +
        '      <g class="chat-float-a"><rect x="22" y="176" width="112" height="30" rx="15" fill="#ec4899"/><text x="78" y="195" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">“I like you...” ♥</text></g>' +
        '      <g class="chat-float-b"><rect x="150" y="182" width="110" height="30" rx="15" fill="#2563eb"/><text x="205" y="201" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">“heiiii !!” 😳</text></g>' +
        '      <g transform="translate(248, 44)">' +
        '        <path d="M-24 22 A36 36 0 0 0 -24 58" fill="none" stroke="#3b82f6" stroke-width="2.5" class="soundwave-arc sw-1"/>' +
        '        <path d="M-36 10 A52 52 0 0 0 -36 70" fill="none" stroke="#60a5fa" stroke-width="2.5" class="soundwave-arc sw-2"/>' +
        '        <path d="M-48 -2 A68 68 0 0 0 -48 82" fill="none" stroke="#93c5fd" stroke-width="2.2" class="soundwave-arc sw-3"/>' +
        '        <ellipse cx="12" cy="36" rx="18" ry="22" fill="#ffffff" stroke="#60a5fa" stroke-width="2.5"/>' +
        '        <rect x="6" y="50" width="12" height="58" rx="6" fill="#ffffff" stroke="#60a5fa" stroke-width="2.5"/>' +
        '        <circle cx="8" cy="36" r="5" fill="#1e293b"/>' +
        "      </g>" +
        "    </svg>" +
        photoPolaroidHtml(ch.linkedPhoto, "Aapki smile pe banda fida ♥", -2.2) +
        "  </div>" +
        '  <div class="scene-interact-row">' +
        '    <button type="button" id="earpodWaveBtn" class="surprise-pill-btn">🎧 Replay the 1:07 AM Confession</button>' +
        '    <span id="earpodHint" class="scene-hint-text">One earpod, blue shirt, heart completely caught off guard</span>' +
        "  </div>" +
        "</div>"
      );
    }

    if (s === "jan26_celebration") {
      var videoSlotHtml = "";
      if (ch.media && ch.media.video) {
        videoSlotHtml =
          '<div class="saved-video-slot">' +
          '  <span class="saved-video-badge">★ Saved 3:06 AM Video Recording</span>' +
          '  <video class="day-memory-video" src="' + safeAttrUrl(ch.media.video) + '" controls playsinline preload="metadata"></video>' +
          "</div>";
      } else {
        videoSlotHtml =
          '<div class="saved-video-placeholder">' +
          '  <span class="saved-video-icon" aria-hidden="true">🎬</span>' +
          '  <div><strong>Saved Video Recording · 3:06 AM</strong><small>Hamari 3:06 AM celebration wali yaad — hamesha special rahegi ♥</small></div>' +
          "</div>";
      }

      return (
        '<div class="scene-box scene-celebration">' +
        '  <div class="garland-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '  <div class="scene-split-row">' +
        '    <div class="jan26-stage">' +
        '      <svg class="scene-svg" viewBox="0 0 320 205" role="img" aria-label="Jan 26 2:18 AM gussa turning into 3:06 AM fireworks celebration">' +
        '        <g class="fw-burst fw-a" transform="translate(76,68)">' +
        '          <circle r="38" fill="none" stroke="#f43f5e" stroke-width="2" stroke-dasharray="4 10"/>' +
        '          <circle r="22" fill="none" stroke="#fbbf24" stroke-width="3" stroke-dasharray="2 8"/>' +
        '          <circle r="5" fill="#fb7185"/>' +
        '        </g>' +
        '        <g class="fw-burst fw-b" transform="translate(244,62)">' +
        '          <circle r="40" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 10"/>' +
        '          <circle r="24" fill="none" stroke="#ec4899" stroke-width="3" stroke-dasharray="2 8"/>' +
        '          <circle r="5" fill="#fcd34d"/>' +
        '        </g>' +
        '        <rect x="40" y="102" width="240" height="80" rx="20" fill="#ffffff" stroke="#fb7185" stroke-width="2.5"/>' +
        '        <text x="90" y="135" text-anchor="middle" font-size="18" font-weight="700" fill="#64748b">2:18 AM</text>' +
        '        <text x="90" y="156" text-anchor="middle" font-size="10" fill="#94a3b8">gussa 😠</text>' +
        '        <text x="160" y="142" text-anchor="middle" font-size="22" fill="#e11d48">→</text>' +
        '        <text x="230" y="135" text-anchor="middle" font-size="18" font-weight="700" fill="#e11d48">3:06 AM</text>' +
        '        <text x="230" y="156" text-anchor="middle" font-size="10" font-weight="700" fill="#be123c">celebration 🎉</text>' +
        '        <text x="160" y="174" text-anchor="middle" font-size="9.5" fill="#881337">Won back her smile in 48 minutes</text>' +
        "      </svg>" +
        videoSlotHtml +
        "    </div>" +
        photoPolaroidHtml(ch.linkedPhoto, "Chotu Don — full hero pose!", 2.4) +
        "  </div>" +
        '  <div class="scene-interact-row">' +
        '    <button type="button" id="jan26FireworksBtn" class="surprise-pill-btn">🎆 Fire the 3:06 AM Celebration</button>' +
        '    <span id="jan26Hint" class="scene-hint-text">Never going to sleep upset — not on my watch</span>' +
        "  </div>" +
        "</div>"
      );
    }

    if (s === "midnight_couple") {
      return (
        '<div class="scene-box scene-sanctuary">' +
        '  <div id="lanternSkyLayer" class="lantern-sky-layer" aria-hidden="true"></div>' +
        '  <div class="scene-split-row">' +
        '    <svg class="scene-svg" viewBox="0 0 320 220" role="img" aria-label="Warm lanterns and two close silhouettes on emotional late night calls">' +
        '      <defs><radialGradient id="sanctAura" cx="50%" cy="55%" r="45%"><stop offset="0%" stop-color="#f0abfc" stop-opacity="0.55"/><stop offset="100%" stop-color="#fdf4ff" stop-opacity="0"/></radialGradient></defs>' +
        '      <circle cx="160" cy="126" r="95" fill="url(#sanctAura)"/>' +
        '      <g class="svg-lantern-sway">' +
        '        <rect x="64" y="34" width="26" height="36" rx="10" fill="#fbbf24" opacity="0.85"/>' +
        '        <rect x="234" y="24" width="22" height="30" rx="8" fill="#f472b6" opacity="0.85"/>' +
        '        <rect x="148" y="18" width="20" height="26" rx="8" fill="#fde047" opacity="0.9"/>' +
        '      </g>' +
        '      <circle cx="122" cy="108" r="22" fill="#86198f" opacity="0.85"/>' +
        '      <path d="M88 206 Q92 136 122 134 Q152 136 156 206 Z" fill="#a21caf" opacity="0.85"/>' +
        '      <circle cx="196" cy="116" r="20" fill="#be123c" opacity="0.85"/>' +
        '      <path d="M164 206 Q168 142 196 140 Q224 142 228 206 Z" fill="#e11d48" opacity="0.85"/>' +
        '      <path d="M160 156 C146 144 138 134 146 126 C152 120 160 128 160 132 C160 128 168 120 174 126 C182 134 174 144 160 156 Z" fill="#fdf2f8" class="svg-beat-heart"/>' +
        '      <text x="160" y="214" text-anchor="middle" font-size="10" font-weight="600" fill="#701a75">Safe space · zero filters · always us</text>' +
        "    </svg>" +
        photoPolaroidHtml(ch.linkedPhoto, "Soft eyes that deserve only gentleness", -2.5) +
        "  </div>" +
        '  <div class="scene-interact-row">' +
        '    <button type="button" id="releaseLanternBtn" class="surprise-pill-btn">🏮 Release a Safe-Place Lantern</button>' +
        '    <span id="lanternHint" class="scene-hint-text">Tap to send a gentle promise drifting upward</span>' +
        "  </div>" +
        "</div>"
      );
    }

    // Chapter VII — birthday_finale ("Then -> Now" comparison!)
    return (
      '<div class="scene-box scene-finale">' +
      '  <div class="bunting-flags" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
      '  <div class="then-now-pair">' +
      photoPolaroidHtml("photo_2026-12-23_13-23-15.jpg", "Tab · Birthday wali nautanki", -3.5) +
      '    <div class="then-now-bridge">' +
      '      <span class="bridge-num">19</span>' +
      '      <span class="bridge-arrow" aria-hidden="true">→</span>' +
      '      <small>24 Dec 2026</small>' +
      "    </div>" +
      photoPolaroidHtml("photo_2026-12-23_13-24-51.jpg", "Ab · Dhoop wali madam", 3.2) +
      "  </div>" +
      '  <div class="finale-quote-banner">“abhi saitan mera bf ha” — my favourite sentence in the whole world ♥</div>' +
      "</div>"
    );
  }

  /* ------------------------------------------------------------------------
     Grand Interactive 19th Birthday Surprises Showcase
     ------------------------------------------------------------------------ */
  function buildSurprisesHtml() {
    var letter = manifestRef.birthdayLetter || {
      greeting: "My Dearest Riddhu,",
      dateLine: "24 December 2026",
      paragraphs: ["Happy 19th Birthday, my love. Thank you for every single memory we share."],
      signOff: "Forever yours,",
      signature: "Your Saitan ♥",
    };
    var reasons = Array.isArray(manifestRef.nineteenReasons)
      ? manifestRef.nineteenReasons
      : [];

    var candleHtml = "";
    for (var c = 0; c < 5; c++) {
      var cx = 82 + c * 29;
      candleHtml +=
        '<g class="cake-candle" transform="translate(' + cx + ', 44)">' +
        '  <rect x="-4" y="16" width="8" height="32" rx="3" fill="' + (c % 2 === 0 ? "#fb7185" : "#fbbf24") + '"/>' +
        '  <path class="candle-flame" d="M0 0 C5 7 5 14 0 16 C-5 14 -5 7 0 0 Z" fill="#fef08a"/>' +
        '  <path class="candle-flame-inner" d="M0 5 C2.5 9 2.5 13 0 14.5 C-2.5 13 -2.5 9 0 5 Z" fill="#f97316"/>' +
        '  <path class="candle-smoke" d="M0 10 Q-5 2 2 -6 Q6 -12 0 -18" fill="none" stroke="rgba(100,116,139,0.55)" stroke-width="2" stroke-linecap="round"/>' +
        "</g>";
    }

    var reasonsHtml = reasons
      .map(function (line, i) {
        var n = i + 1 < 10 ? "0" + (i + 1) : String(i + 1);
        return (
          '<button type="button" class="reason-flip-card" data-reason-idx="' + i + '" aria-pressed="false" aria-label="Reason ' + (i + 1) + ' — tap to flip">' +
          '  <span class="reason-card-inner">' +
          '    <span class="reason-front"><strong>' + n + '</strong><small>Tap me ♥</small></span>' +
          '    <span class="reason-back">' + escapeHtml(line) + "</span>" +
          "  </span>" +
          "</button>"
        );
      })
      .join("");

    return (
      '<section id="daySurprises" class="day-surprises-section" aria-label="19th Birthday Surprises">' +
      '  <div class="surprises-head">' +
      '    <span class="section-eyebrow">24 Dec 2026 · Made Just For You</span>' +
      '    <h2 class="section-heading">Your 19th Birthday Surprises</h2>' +
      '    <p class="section-sub">Blow out your candles, unwrap your promises, break the wax seal, and flip all 19 little notes.</p>' +
      "  </div>" +
      '  <div class="surprises-trio">' +
      '    <div class="surprise-card" id="cakeCard">' +
      '      <span class="surprise-num">Surprise 01</span>' +
      '      <h3>Make a Wish, Riddhu</h3>' +
      '      <div class="cake-stage" id="cakeStage">' +
      '        <svg class="cake-svg" viewBox="0 0 280 210" role="img" aria-label="Interactive 19th Birthday Cake with candles">' +
      '          <ellipse cx="140" cy="188" rx="112" ry="14" fill="#fde68a" opacity="0.55"/>' +
      '          <rect x="44" y="132" width="192" height="52" rx="16" fill="#fda4af"/>' +
      '          <path d="M44 148 Q68 164 92 148 Q116 164 140 148 Q164 164 188 148 Q212 164 236 148 L236 138 Q236 128 222 128 L58 128 Q44 128 44 138 Z" fill="#fff1f2"/>' +
      '          <rect x="64" y="90" width="152" height="44" rx="14" fill="#fb7185"/>' +
      '          <path d="M64 104 Q88 120 112 104 Q140 120 168 104 Q192 120 216 104 L216 94 Q216 86 202 86 L78 86 Q64 86 64 94 Z" fill="#fff7ed"/>' +
      '          <text x="140" y="166" text-anchor="middle" font-size="14" font-weight="700" fill="#881337" letter-spacing="2">HAPPY 19TH</text>' +
      candleHtml +
      '          <g transform="translate(140,26)"><circle r="16" fill="#fbbf24" stroke="#fff7ed" stroke-width="2"/><text y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#78350f">19</text></g>' +
      "        </svg>" +
      "      </div>" +
      '      <button type="button" id="birthdayCakeBtn" class="cta-btn cta-btn-day" aria-pressed="false">Blow Out Candles 🎂</button>' +
      '      <p id="cakeWishMsg" class="surprise-reveal-msg">Aankhein band karke apni wish maango, phir upar tap karo.</p>' +
      "    </div>" +

      '    <div class="surprise-card" id="giftCard">' +
      '      <span class="surprise-num">Surprise 02</span>' +
      '      <h3>Unwrap Your Promises</h3>' +
      '      <div class="gift-stage" id="giftStage">' +
      '        <div class="css-gift-box" id="cssGiftBox" aria-hidden="true">' +
      '          <div class="gift-lid"><span class="gift-bow"></span></div>' +
      '          <div class="gift-body"><span class="gift-ribbon-v"></span></div>' +
      '          <span class="gift-spark">✦</span>' +
      "        </div>" +
      "      </div>" +
      '      <button type="button" id="giftBoxBtn" class="cta-btn cta-btn-day" aria-pressed="false">Unwrap Gift Box 🎁</button>' +
      '      <div id="giftRevealList" class="gift-reveal-list" hidden>' +
      '        <p><strong>1.</strong> Ab kabhi koi post ignore nahi hogi, pakka ♥</p>' +
      '        <p><strong>2.</strong> 3:06 AM se pehle hi aapko mana lunga, hamesha</p>' +
      '        <p><strong>3.</strong> Jitni chaho late-night calls, main hamesha sununga</p>' +
      "      </div>" +
      "    </div>" +

      '    <div class="surprise-card" id="letterTriggerCard">' +
      '      <span class="surprise-num">Surprise 03</span>' +
      '      <h3>A Letter From Your Saitan</h3>' +
      '      <div class="envelope-stage" id="envelopeStage">' +
      '        <div class="wax-envelope" id="waxEnvelope">' +
      '          <div class="env-flap"></div>' +
      '          <div class="env-body"><span>For Riddhu</span><small>24 Dec 2026</small></div>' +
      '          <span class="wax-seal" aria-hidden="true">R♥</span>' +
      "        </div>" +
      "      </div>" +
      '      <button type="button" id="loveLetterBtn" class="cta-btn cta-btn-day" aria-pressed="false">Open Wax-Sealed Letter 💌</button>' +
      '      <p id="letterHintMsg" class="surprise-reveal-msg">Haa, bilkul dil se likha hai aapke 19th birthday ke liye.</p>' +
      "    </div>" +
      "  </div>" +

      '  <div id="loveLetterPaper" class="love-letter-paper" hidden>' +
      '    <div class="letter-header">' +
      '      <span class="letter-date">' + escapeHtml(letter.dateLine) + "</span>" +
      '      <h3>' + escapeHtml(letter.greeting) + "</h3>" +
      "    </div>" +
      '    <div class="letter-body">' +
      letter.paragraphs
        .map(function (para) {
          return "<p>" + escapeHtml(para) + "</p>";
        })
        .join("") +
      "    </div>" +
      '    <div class="letter-signoff">' +
      "      <span>" + escapeHtml(letter.signOff) + "</span>" +
      "      <strong>" + escapeHtml(letter.signature) + "</strong>" +
      "    </div>" +
      '    <button type="button" id="closeLetterBtn" class="m1-btn">Fold Letter Back</button>' +
      "  </div>" +

      (reasons.length
        ? '<div class="reasons-section" id="dayReasons">' +
          '  <div class="reasons-head">' +
          '    <div>' +
          '      <span class="section-eyebrow">One Card For Every Year</span>' +
          '      <h3 class="section-heading">19 Little Things I Adore About You</h3>' +
          "    </div>" +
          '    <button type="button" id="flipAllReasonsBtn" class="surprise-pill-btn">Reveal All 19</button>' +
          "  </div>" +
          '  <div class="reasons-grid">' + reasonsHtml + "</div>" +
          "</div>"
        : "") +
      "</section>"
    );
  }

  /* ------------------------------------------------------------------------
     Render Full Scrollable Day Mode DOM
     ------------------------------------------------------------------------ */
  function renderDayMode() {
    if (!mountEl) return;

    var anchorChips = chapters
      .map(function (ch, idx) {
        var roman = ["I", "II", "III", "IV", "V", "VI", "VII"][idx] || String(idx + 1);
        return (
          '<button type="button" class="day-anchor-dot' +
          (idx === 0 ? " is-active" : "") +
          '" data-scroll-ch="' + idx + '" aria-label="Jump to ' + escapeHtml(ch.title) + '">' +
          roman +
          "</button>"
        );
      })
      .join("");

    var timelineRibbon = chapters
      .map(function (ch, idx) {
        return (
          '<button type="button" class="ribbon-stop" data-scroll-ch="' + idx + '">' +
          '  <span class="ribbon-dot"></span>' +
          '  <span class="ribbon-date">' + escapeHtml(ch.date) + "</span>" +
          "</button>"
        );
      })
      .join("");

    var chaptersHtml = chapters
      .map(function (ch, idx) {
        var song = ch.songId && songsMap[ch.songId] ? songsMap[ch.songId] : null;
        var songRange =
          song && song.endAt ? formatMmSs(song.startAt) + "–" + formatMmSs(song.endAt) : "Chorus";
        var songPill = song
          ? '<div class="day-song-pill" data-day-song-idx="' + idx + '">' +
            '  <span class="song-bars" aria-hidden="true"><i></i><i></i><i></i></span>' +
            "  <strong>" + escapeHtml(song.title) + "</strong>" +
            "  <span>· " + escapeHtml(song.artist) + " · " + escapeHtml(songRange) + "</span>" +
            "</div>"
          : "";
        var hisLineHtml = ch.hisLine
          ? '<blockquote class="day-his-line">' +
            '  <span class="his-line-eyebrow">Haa, Meri Side Se ♥</span>' +
            "  <p>“" + escapeHtml(ch.hisLine) + "”</p>" +
            "</blockquote>"
          : "";
        var quoteHtml = ch.quote
          ? '<div class="day-quote-chip">“' + escapeHtml(ch.quote) + "”</div>"
          : "";

        var pal = ch.palette || {};
        return (
          '<article class="day-chapter-band' +
          (idx % 2 === 1 ? " is-alt" : "") +
          '" id="day-chapter-' + escapeHtml(ch.id) +
          '" data-day-chapter-idx="' + idx +
          '" data-chapter-id="' + escapeHtml(ch.id) +
          '" style="--ch-bg:' + escapeHtml(pal.bg || "#fff7ed") +
          ";--ch-accent:" + escapeHtml(pal.accent || "#e11d48") +
          ";--ch-secondary:" + escapeHtml(pal.secondary || "#f59e0b") + ';">' +
          '  <div class="day-chapter-inner">' +
          '    <div class="day-chapter-copy">' +
          '      <span class="day-ch-stamp">' + escapeHtml(ch.stamp || "Chapter") + "</span>" +
          '      <div class="day-ch-date">' + escapeHtml(ch.date) + "</div>" +
          '      <h2 class="day-ch-title">' + escapeHtml(ch.title) + "</h2>" +
          '      <p class="day-ch-body">' + escapeHtml(ch.body) + "</p>" +
          quoteHtml +
          hisLineHtml +
          songPill +
          "    </div>" +
          '    <div class="day-chapter-visual">' +
          buildSceneHtml(ch) +
          "    </div>" +
          "  </div>" +
          "</article>"
        );
      })
      .join("");

    mountEl.innerHTML =
      '<canvas id="dayAmbientCanvas" class="day-ambient-canvas" aria-hidden="true"></canvas>' +
      '<div class="day-progress-hud" role="navigation" aria-label="Story chapter quick jumps">' +
      '  <div class="day-progress-track"><div id="dayProgressFill" class="day-progress-fill"></div></div>' +
      '  <div class="day-anchor-row">' +
      anchorChips +
      '    <button type="button" class="day-anchor-dot is-special" data-scroll-target="#daySurprises" aria-label="Jump to birthday surprises">🎂</button>' +
      "  </div>" +
      "</div>" +
      '<section class="day-hero-band" aria-label="Day Story Opening">' +
      '  <div class="day-hero-blobs" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '  <div class="day-hero-grid">' +
      '    <div class="day-hero-copy">' +
      '      <span class="day-hero-badge">✦ Scrollable Love Story · 24 Dec 2026</span>' +
      '      <h1 class="day-hero-title">Nineteen Years of <span>Riddhu</span></h1>' +
      '      <p class="day-hero-lead">No “Next” buttons, bas aaram se neeche scroll karte jaao — hamara har ek time, har ek call, aur aapke 19th birthday ke chhote-chhote surprises yahin hain.</p>' +
      '      <blockquote class="day-prologue-note">“Aapne hamari kahani ek-ek time ke saath itne pyaar se likhi thi. Ab meri baari hai — haa, aapse dil se kehne ki, ki har ek moment mere liye kitna khaas hai.” <cite>— Your Saitan ♥</cite></blockquote>' +
      '      <div class="day-hero-actions">' +
      '        <button type="button" class="cta-btn cta-btn-day" data-scroll-ch="0">Start Scrolling ↓</button>' +
      '        <button type="button" class="cta-btn cta-btn-ghost" data-scroll-target="#daySurprises">Jump to Cake &amp; Letter 🎂</button>' +
      "      </div>" +
      "    </div>" +
      '    <div class="day-hero-collage" aria-hidden="false">' +
      photoPolaroidHtml("photo_2026-12-23_13-23-15.jpg", "Birthday wali nautanki", -7) +
      photoPolaroidHtml("photo_2026-12-23_13-24-51.jpg", "Nazar na lage · 19", 4) +
      photoPolaroidHtml("photo_2026-12-23_13-23-54.jpg", "Chashme wali madam", -2) +
      "    </div>" +
      "  </div>" +
      '  <div class="day-timeline-ribbon" role="navigation" aria-label="Story timestamps">' +
      timelineRibbon +
      "  </div>" +
      "</section>" +
      '<div class="day-chapters-flow">' +
      chaptersHtml +
      "</div>" +
      buildSurprisesHtml() +
      '<section class="day-closing-portal" aria-label="Switch to Night Diamonds">' +
      '  <div class="closing-stars" aria-hidden="true">✦ ✧ ⋆ ✦ ✧</div>' +
      '  <span class="closing-eyebrow">One More Surprise Waiting in the Dark</span>' +
      '  <h2>Now Let the Stars Draw Your Face</h2>' +
      '  <p>When daylight settles, step into Night Diamonds — pure black sky, half moon, and shiny white diamond pixels gathering into your portrait and your name.</p>' +
      '  <button type="button" id="dayToNightBtn" class="cta-btn cta-btn-night">Enter Night Diamonds ✦</button>' +
      "</section>";

    ambCanvas = document.getElementById("dayAmbientCanvas");
    ambCtx = ambCanvas ? ambCanvas.getContext("2d") : null;

    bindDayInteractions();
    setupDayObservers();
  }

  /* ------------------------------------------------------------------------
     Interactive Micro-Surprises & Confetti
     ------------------------------------------------------------------------ */
  function spawnBurst(cx, cy, count, palette) {
    if (prefersReducedMotion()) return;
    var colors = palette || ["#f43f5e", "#fbbf24", "#ec4899", "#fb7185", "#a855f7", "#38bdf8"];
    var n = Math.min(count || 36, 70);
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 95 + Math.random() * 230;
      bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 9,
        life: 1.0,
        decay: 0.55 + Math.random() * 0.45,
        shape: i % 3 === 0 ? "heart" : i % 3 === 1 ? "circle" : "rect",
      });
    }
    if (bursts.length > 220) {
      bursts.splice(0, bursts.length - 220);
    }
  }

  function burstFromElement(el, count, palette) {
    if (!el || !el.getBoundingClientRect) {
      spawnBurst(ambW * 0.5, ambH * 0.45, count, palette);
      return;
    }
    var r = el.getBoundingClientRect();
    spawnBurst(r.left + r.width * 0.5, r.top + r.height * 0.4, count, palette);
  }

  function bindDayInteractions() {
    // Quick jumps
    mountEl.querySelectorAll("[data-scroll-ch]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-scroll-ch"), 10);
        if (!isNaN(idx)) scrollToChapter(idx);
      });
    });
    mountEl.querySelectorAll("[data-scroll-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sel = btn.getAttribute("data-scroll-target");
        var target = sel ? mountEl.querySelector(sel) : null;
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Ch I — Smartwatch 10:35 <-> 11:47
    var watchBtn = document.getElementById("watchToggleBtn");
    if (watchBtn) {
      watchBtn.addEventListener("click", function () {
        watchMode = watchMode === "10:35" ? "11:47" : "10:35";
        var tEl = document.getElementById("smartwatchTimeText");
        var sEl = document.getElementById("smartwatchSubText");
        var hEl = document.getElementById("watchCaptionHint");
        if (tEl) tEl.textContent = watchMode;
        if (sEl) sEl.textContent = watchMode === "11:47" ? "FELL IN LOVE" : "FIRST CALL";
        if (hEl) {
          hEl.textContent =
            watchMode === "11:47"
              ? "11:47 — the exact minute my heart knew it was you ♥"
              : "10:35 — yellow kurta & smartwatch after our ladai";
        }
        burstFromElement(watchBtn, 28, ["#f59e0b", "#fbbf24", "#fde047", "#fb7185"]);
      });
    }

    // Ch II — Dec 15 Like Fix
    var likeBtn = document.getElementById("dec15LikeBtn");
    if (likeBtn) {
      likeBtn.addEventListener("click", function () {
        dec15Liked = !dec15Liked;
        var icon = document.getElementById("dec15HeartIcon");
        var lbl = document.getElementById("dec15LikeLabel");
        var msg = document.getElementById("dec15ApologyMsg");
        likeBtn.classList.toggle("is-liked", dec15Liked);
        likeBtn.setAttribute("aria-pressed", dec15Liked ? "true" : "false");
        if (icon) icon.textContent = dec15Liked ? "♥" : "♡";
        if (lbl) lbl.textContent = dec15Liked ? "∞ likes — Forgiven? ♥" : "0 likes — Fix my mistake";
        if (msg) {
          msg.textContent = dec15Liked
            ? "1,000 baar sorry yaar! Ab ye photo hamesha ke liye liked aur saved hai ♥"
            : "Abhi bhi wait hai Saitan ke like ka...";
        }
        if (dec15Liked) burstFromElement(likeBtn, 32, ["#e11d48", "#f43f5e", "#f472b6", "#fda4af"]);
      });
    }

    // Ch III — Soulmates Hearts
    var smBtn = document.getElementById("soulmatesBtn");
    if (smBtn) {
      smBtn.addEventListener("click", function () {
        soulmatesPulled = !soulmatesPulled;
        var svg = document.getElementById("soulmatesSvg");
        var hint = document.getElementById("soulmatesHint");
        if (svg) svg.classList.toggle("is-united", soulmatesPulled);
        if (hint) {
          hint.textContent = soulmatesPulled
            ? "Haa, Jan 1 raat 1:26 AM — best friends se soulmates ♥"
            : "New Year raat ne sab kuch badal diya tha";
        }
        burstFromElement(smBtn, 28, ["#7c3aed", "#c084fc", "#ec4899", "#fbbf24"]);
      });
    }

    // Ch IV — Earpod Wave Replay
    var epBtn = document.getElementById("earpodWaveBtn");
    if (epBtn) {
      epBtn.addEventListener("click", function () {
        var svg = document.getElementById("earpodSvg");
        var hint = document.getElementById("earpodHint");
        if (svg) {
          svg.classList.remove("is-pulsing");
          void svg.offsetWidth;
          svg.classList.add("is-pulsing");
        }
        if (hint) {
          hint.textContent =
            "Sach mein us din mera dimaag blank ho gaya tha — woh “heiiii” khushi aur confusion mein nikal gaya tha!";
        }
        burstFromElement(epBtn, 26, ["#2563eb", "#38bdf8", "#93c5fd", "#f472b6"]);
      });
    }

    // Ch V — Jan 26 3:06 AM Fireworks
    var fwBtn = document.getElementById("jan26FireworksBtn");
    if (fwBtn) {
      fwBtn.addEventListener("click", function () {
        var hint = document.getElementById("jan26Hint");
        if (hint) hint.textContent = "3:06 AM — still my proudest win, still our favourite recording 🎉";
        burstFromElement(fwBtn, 46, ["#e11d48", "#fbbf24", "#fb7185", "#a855f7", "#38bdf8"]);
      });
    }

    // Ch VI — Release Wish Lantern
    var lanternBtn = document.getElementById("releaseLanternBtn");
    var lanternNotes = [
      "Aapke har aansu mere saath safe hain.",
      "Haa, aap kabhi zyada nahi ho — bilkul perfect ho.",
      "Main hamesha aapka calm place hoon.",
      "Jab bhi call karoge, main uthaunga.",
      "Bina kisi dar ke, sirf hum dono.",
    ];
    if (lanternBtn) {
      lanternBtn.addEventListener("click", function () {
        var sky = document.getElementById("lanternSkyLayer");
        var hint = document.getElementById("lanternHint");
        var note = lanternNotes[lanternCount % lanternNotes.length];
        lanternCount += 1;
        if (sky) {
          var orb = document.createElement("span");
          orb.className = "floating-lantern";
          orb.style.left = (12 + ((lanternCount * 23) % 76)) + "%";
          orb.textContent = "🏮";
          sky.appendChild(orb);
          setTimeout(function () {
            if (orb.parentNode) orb.parentNode.removeChild(orb);
          }, 3600);
        }
        if (hint) hint.textContent = note + " (" + lanternCount + " sent)";
        burstFromElement(lanternBtn, 16, ["#fbbf24", "#f472b6", "#e879f9"]);
      });
    }

    // Surprise 01 — Cake Blow Out
    var cakeBtn = document.getElementById("birthdayCakeBtn");
    if (cakeBtn) {
      cakeBtn.addEventListener("click", function () {
        cakeBlown = !cakeBlown;
        var card = document.getElementById("cakeCard");
        var wish = document.getElementById("cakeWishMsg");
        if (card) card.classList.toggle("is-blown", cakeBlown);
        cakeBtn.setAttribute("aria-pressed", cakeBlown ? "true" : "false");
        cakeBtn.textContent = cakeBlown ? "Relight Candles ✨" : "Blow Out Candles 🎂";
        if (wish) {
          wish.textContent = cakeBlown
            ? "Happy 19th Birthday, Riddhu! Aapki har ek wish sach ho jaaye — haa, main hamesha aapke saath hoon ♥"
            : "Aankhein band karke apni wish maango, phir upar tap karo.";
        }
        if (cakeBlown) {
          burstFromElement(cakeBtn, 56, ["#f43f5e", "#fbbf24", "#fde047", "#ec4899", "#fb7185"]);
        }
      });
    }

    // Surprise 02 — Gift Box
    var giftBtn = document.getElementById("giftBoxBtn");
    if (giftBtn) {
      giftBtn.addEventListener("click", function () {
        giftOpened = !giftOpened;
        var box = document.getElementById("cssGiftBox");
        var list = document.getElementById("giftRevealList");
        if (box) box.classList.toggle("is-opened", giftOpened);
        if (list) list.hidden = !giftOpened;
        giftBtn.setAttribute("aria-pressed", giftOpened ? "true" : "false");
        giftBtn.textContent = giftOpened ? "Close Gift Box" : "Unwrap Gift Box 🎁";
        if (giftOpened) {
          burstFromElement(giftBtn, 40, ["#e11d48", "#fbbf24", "#a855f7", "#38bdf8"]);
        }
      });
    }

    // Surprise 03 — Wax-Sealed Love Letter
    var letterBtn = document.getElementById("loveLetterBtn");
    var closeLetterBtn = document.getElementById("closeLetterBtn");
    var toggleLetter = function (forceVal) {
      letterOpened = typeof forceVal === "boolean" ? forceVal : !letterOpened;
      var env = document.getElementById("waxEnvelope");
      var paper = document.getElementById("loveLetterPaper");
      var hint = document.getElementById("letterHintMsg");
      if (env) env.classList.toggle("is-opened", letterOpened);
      if (paper) paper.hidden = !letterOpened;
      if (letterBtn) {
        letterBtn.setAttribute("aria-pressed", letterOpened ? "true" : "false");
        letterBtn.textContent = letterOpened ? "Fold Letter Back" : "Open Wax-Sealed Letter 💌";
      }
      if (hint) {
        hint.textContent = letterOpened
          ? "Aaram se padhna — har ek line dil se hai ♥"
          : "Haa, bilkul dil se likha hai aapke 19th birthday ke liye.";
      }
      if (letterOpened) {
        burstFromElement(letterBtn, 32, ["#be123c", "#f43f5e", "#fbbf24"]);
        if (paper) {
          setTimeout(function () {
            paper.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }, 120);
        }
      }
    };
    if (letterBtn) {
      letterBtn.addEventListener("click", function () {
        toggleLetter();
      });
    }
    if (closeLetterBtn) {
      closeLetterBtn.addEventListener("click", function () {
        toggleLetter(false);
      });
    }

    // 19 Flip Cards
    mountEl.querySelectorAll(".reason-flip-card").forEach(function (card) {
      card.addEventListener("click", function () {
        var flipped = card.classList.toggle("is-flipped");
        card.setAttribute("aria-pressed", flipped ? "true" : "false");
        if (flipped) burstFromElement(card, 8, ["#f43f5e", "#fbbf24", "#ec4899"]);
      });
    });

    var flipAllBtn = document.getElementById("flipAllReasonsBtn");
    if (flipAllBtn) {
      flipAllBtn.addEventListener("click", function () {
        allReasonsFlipped = !allReasonsFlipped;
        mountEl.querySelectorAll(".reason-flip-card").forEach(function (card) {
          card.classList.toggle("is-flipped", allReasonsFlipped);
          card.setAttribute("aria-pressed", allReasonsFlipped ? "true" : "false");
        });
        flipAllBtn.textContent = allReasonsFlipped ? "Fold All 19 Back" : "Reveal All 19";
        if (allReasonsFlipped) burstFromElement(flipAllBtn, 36);
      });
    }

    // Day -> Night Portal
    var toNightBtn = document.getElementById("dayToNightBtn");
    if (toNightBtn) {
      toNightBtn.addEventListener("click", function () {
        if (ns.Router && typeof ns.Router.setView === "function") {
          ns.Router.setView("night", { fromGesture: true });
        }
      });
    }
  }

  function setupDayObservers() {
    if (chapterObserver) {
      chapterObserver.disconnect();
      chapterObserver = null;
    }
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }

    var chapterEls = mountEl.querySelectorAll(".day-chapter-band");
    if ("IntersectionObserver" in window) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
            }
          });
        },
        { threshold: 0.1 }
      );
      chapterEls.forEach(function (el) {
        revealObserver.observe(el);
      });

      chapterObserver = new IntersectionObserver(
        function (entries) {
          if (!mounted) return;
          var best = null;
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              if (!best || entry.intersectionRatio > best.intersectionRatio) {
                best = entry;
              }
            }
          });
          if (best) {
            var idx = parseInt(best.target.getAttribute("data-day-chapter-idx"), 10);
            if (!isNaN(idx) && idx !== activeChapterIdx) {
              setActiveDayChapter(idx);
            }
          }
        },
        { threshold: [0.25, 0.5, 0.75] }
      );
      chapterEls.forEach(function (el) {
        chapterObserver.observe(el);
      });
    } else {
      chapterEls.forEach(function (el) {
        el.classList.add("is-revealed");
      });
    }

    if (!scrollBound) {
      scrollBound = true;
      window.addEventListener("scroll", onDayScroll, { passive: true });
      window.addEventListener("resize", resizeAmbientCanvas);
    }
  }

  function onDayScroll() {
    if (!mounted) return;
    var fill = document.getElementById("dayProgressFill");
    if (!fill) return;
    var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    fill.style.width = pct.toFixed(1) + "%";
  }

  function setActiveDayChapter(idx) {
    activeChapterIdx = idx;
    var ch = chapters[idx];
    if (!mountEl) return;
    mountEl.querySelectorAll(".day-anchor-dot[data-scroll-ch]").forEach(function (dot) {
      var isAct = parseInt(dot.getAttribute("data-scroll-ch"), 10) === idx;
      dot.classList.toggle("is-active", isAct);
    });
    mountEl.querySelectorAll(".day-song-pill[data-day-song-idx]").forEach(function (pill) {
      var isAct = parseInt(pill.getAttribute("data-day-song-idx"), 10) === idx;
      pill.classList.toggle("is-playing", isAct && Boolean(ns.AudioManager && ns.AudioManager.getState().isPlaying));
    });
    if (mounted && ch && callbacks && typeof callbacks.onChapterActive === "function") {
      callbacks.onChapterActive(ch, idx);
    }
  }

  function scrollToChapter(idx) {
    if (!mountEl) return;
    var target = mountEl.querySelector('.day-chapter-band[data-day-chapter-idx="' + idx + '"]');
    if (target) {
      target.classList.add("is-revealed");
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveDayChapter(idx);
    }
  }

  /* ------------------------------------------------------------------------
     Lightweight 60fps Ambient Canvas (Petals + Bokeh + Confetti Bursts)
     ------------------------------------------------------------------------ */
  function resizeAmbientCanvas() {
    if (!ambCanvas || !ambCtx) return;
    ambW = window.innerWidth;
    ambH = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ambCanvas.width = Math.floor(ambW * dpr);
    ambCanvas.height = Math.floor(ambH * dpr);
    ambCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedAmbientParticles() {
    petals = [];
    bokeh = [];
    var petalCount = ambW < 760 ? 18 : 30;
    var bokehCount = ambW < 760 ? 7 : 12;
    var petalColors = ["#fda4af", "#fbcfe8", "#fde68a", "#fed7aa", "#e9d5ff"];
    var i;
    for (i = 0; i < petalCount; i++) {
      petals.push({
        x: Math.random() * ambW,
        y: Math.random() * ambH,
        r: 4 + Math.random() * 5,
        vy: 14 + Math.random() * 20,
        swayAmp: 14 + Math.random() * 22,
        swayFreq: 0.6 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 1.4,
        color: petalColors[i % petalColors.length],
        alpha: 0.32 + Math.random() * 0.35,
      });
    }
    for (i = 0; i < bokehCount; i++) {
      bokeh.push({
        x: Math.random() * ambW,
        y: Math.random() * ambH,
        r: 36 + Math.random() * 68,
        vy: -5 - Math.random() * 8,
        vx: (Math.random() - 0.5) * 10,
        color: i % 2 === 0 ? "rgba(251, 191, 36, 0.08)" : "rgba(244, 114, 182, 0.075)",
      });
    }
  }

  function animateAmbient(now) {
    if (!mounted || !ambCtx) {
      ambRaf = null;
      return;
    }
    ambRaf = requestAnimationFrame(animateAmbient);
    if (!ambLast) ambLast = now;
    var dt = Math.min(0.05, (now - ambLast) / 1000);
    ambLast = now;
    var tSec = now / 1000;

    ambCtx.clearRect(0, 0, ambW, ambH);

    // Warm sunlight bokeh orbs
    var i;
    for (i = 0; i < bokeh.length; i++) {
      var b = bokeh[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -b.r) b.y = ambH + b.r;
      if (b.x < -b.r) b.x = ambW + b.r;
      if (b.x > ambW + b.r) b.x = -b.r;
      ambCtx.beginPath();
      ambCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ambCtx.fillStyle = b.color;
      ambCtx.fill();
    }

    // Floating petals
    if (!prefersReducedMotion()) {
      for (i = 0; i < petals.length; i++) {
        var pt = petals[i];
        pt.y += pt.vy * dt;
        pt.x += Math.sin(tSec * pt.swayFreq + pt.phase) * pt.swayAmp * dt;
        pt.rot += pt.vr * dt;
        if (pt.y > ambH + 20) {
          pt.y = -20;
          pt.x = Math.random() * ambW;
        }
        ambCtx.save();
        ambCtx.translate(pt.x, pt.y);
        ambCtx.rotate(pt.rot);
        ambCtx.globalAlpha = pt.alpha;
        ambCtx.fillStyle = pt.color;
        ambCtx.beginPath();
        ambCtx.ellipse(0, 0, pt.r, pt.r * 0.56, 0, 0, Math.PI * 2);
        ambCtx.fill();
        ambCtx.restore();
      }
    }

    // Surprise confetti & heart bursts
    for (i = bursts.length - 1; i >= 0; i--) {
      var cf = bursts[i];
      cf.vy += 320 * dt;
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.rot += cf.vr * dt;
      cf.life -= cf.decay * dt;
      if (cf.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      ambCtx.save();
      ambCtx.globalAlpha = Math.max(0, Math.min(1, cf.life));
      ambCtx.translate(cf.x, cf.y);
      ambCtx.rotate(cf.rot);
      ambCtx.fillStyle = cf.color;
      if (cf.shape === "circle") {
        ambCtx.beginPath();
        ambCtx.arc(0, 0, cf.size * 0.55, 0, Math.PI * 2);
        ambCtx.fill();
      } else if (cf.shape === "heart") {
        var s = cf.size * 0.45;
        ambCtx.beginPath();
        ambCtx.moveTo(0, s * 0.8);
        ambCtx.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.7, -s * 1.5, 0, -s * 0.5);
        ambCtx.bezierCurveTo(s * 0.7, -s * 1.5, s * 1.4, -s * 0.2, 0, s * 0.8);
        ambCtx.fill();
      } else {
        ambCtx.fillRect(-cf.size * 0.5, -cf.size * 0.3, cf.size, cf.size * 0.6);
      }
      ambCtx.restore();
    }
  }

  function init(el, manifest, cb) {
    if (!el) return;
    containerEl = el;
    manifestRef = manifest || {};
    callbacks = cb || {};
    chapters = Array.isArray(manifestRef.dayChapters) ? manifestRef.dayChapters : [];
    songsMap = manifestRef.songs || {};
    galleryByName = {};
    (manifestRef.galleryPhotos || []).forEach(function (p) {
      if (p.filename) galleryByName[p.filename] = p;
    });
    mountEl = containerEl.querySelector("#dayStoryMount") || containerEl;
    renderDayMode();
  }

  function mount() {
    if (mounted) return;
    mounted = true;
    resizeAmbientCanvas();
    seedAmbientParticles();
    ambLast = 0;
    if (ambCanvas && ambCtx && !ambRaf) {
      ambRaf = requestAnimationFrame(animateAmbient);
    }
    onDayScroll();
    var first = mountEl && mountEl.querySelector(".day-chapter-band");
    if (first) first.classList.add("is-revealed");
    if (chapters.length > 0 && callbacks && typeof callbacks.onChapterActive === "function") {
      callbacks.onChapterActive(chapters[activeChapterIdx] || chapters[0], activeChapterIdx);
    }
  }

  function unmount() {
    mounted = false;
    if (ambRaf !== null) {
      cancelAnimationFrame(ambRaf);
      ambRaf = null;
    }
    bursts = [];
  }

  ns.DayMode = {
    init: init,
    mount: mount,
    unmount: unmount,
    isMounted: function () {
      return mounted;
    },
    scrollToChapter: scrollToChapter,
    triggerConfetti: function (x, y) {
      spawnBurst(x || ambW * 0.5, y || ambH * 0.4, 38);
    },
  };
})(window.RiddhuApp = window.RiddhuApp || {});
