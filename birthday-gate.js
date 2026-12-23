/**
 * ============================================================================
 * BirthdayGate — Midnight Countdown & Secret Password Lock Curtain
 * ============================================================================
 * - Locks the site until 2026-12-24T00:00:00+05:30 OR secret pass "chotu don"
 * - Auto-unlocks the exact second the timer hits zero
 * - Unlocks immediately on entering "chotu don" (case-insensitive, trimmed)
 *   and triggers audio unlock right from that user gesture so music starts instant
 * - Uses sessionStorage so refreshes keep the preview open in the same tab
 *   without permanently removing the lock before midnight
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var UNLOCK_ISO = "2026-12-24T00:00:00+05:30";
  var SECRET_PHRASE = "chotu don";
  var SESSION_KEY = "riddhu_bday_gate_unlocked_v1";

  var gateEl = null;
  var timerId = null;
  var unlocked = false;
  var onUnlockCb = null;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function targetMs() {
    var ms = new Date(UNLOCK_ISO).getTime();
    return Number.isFinite(ms) ? ms : Date.now();
  }

  function isPastDeadline() {
    return Date.now() >= targetMs();
  }

  function hasSessionUnlock() {
    try {
      return window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function markSessionUnlock() {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch (_) {}
  }

  function isUnlocked() {
    return unlocked || isPastDeadline() || hasSessionUnlock();
  }

  function normalizePass(val) {
    return String(val || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function buildGateDom() {
    var existing = document.getElementById("birthdayLockGate");
    if (existing) return existing;

    var el = document.createElement("div");
    el.id = "birthdayLockGate";
    el.className = "bday-gate";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Birthday countdown lock screen");

    var stars = "";
    for (var i = 0; i < 28; i++) {
      var lx = (i * 37 + 11) % 100;
      var ty = (i * 53 + 7) % 100;
      var d = (i % 5) * 0.45;
      var sz = i % 4 === 0 ? 3 : 2;
      stars +=
        '<i class="gate-star" style="left:' + lx + "%;top:" + ty +
        "%;width:" + sz + "px;height:" + sz + "px;animation-delay:" + d + 's;"></i>';
    }

    el.innerHTML =
      '<div class="gate-bg-stars" aria-hidden="true">' + stars + "</div>" +
      '<div class="gate-glow gate-glow-a" aria-hidden="true"></div>' +
      '<div class="gate-glow gate-glow-b" aria-hidden="true"></div>' +
      '<div class="gate-card">' +
      '  <span class="gate-badge">✦ 24 Dec 2026 · 12:00 AM</span>' +
      '  <h1 class="gate-title">Riddhu’s <span>19th Birthday</span> Surprise</h1>' +
      '  <p class="gate-sub">Haa, abhi thoda wait karna padega madam! Theek raat 12 baje ye khud khul jaayega… ya phir secret password daal ke abhi open karo ♥</p>' +
      '  <div class="gate-timer" id="gateCountdownGrid" aria-live="polite">' +
      '    <div class="gate-time-box"><strong id="gateDays">00</strong><span>Days</span></div>' +
      '    <span class="gate-colon" aria-hidden="true">:</span>' +
      '    <div class="gate-time-box"><strong id="gateHours">00</strong><span>Hrs</span></div>' +
      '    <span class="gate-colon" aria-hidden="true">:</span>' +
      '    <div class="gate-time-box"><strong id="gateMins">00</strong><span>Min</span></div>' +
      '    <span class="gate-colon" aria-hidden="true">:</span>' +
      '    <div class="gate-time-box"><strong id="gateSecs">00</strong><span>Sec</span></div>' +
      "  </div>" +
      '  <div class="gate-divider"><span>OR OPEN EARLY</span></div>' +
      '  <form id="gatePassForm" class="gate-form" autocomplete="off">' +
      '    <input id="gatePassInput" class="gate-input" type="password" placeholder="Enter secret password..." aria-label="Secret password" />' +
      '    <button id="gateUnlockBtn" class="gate-btn" type="submit">Unlock Surprise ♥</button>' +
      "  </form>" +
      '  <p id="gateErrorMsg" class="gate-error" role="alert" hidden></p>' +
      '  <button type="button" id="gateTogglePeek" class="gate-peek-btn">Show password</button>' +
      '  <p class="gate-foot">Made with dil se for your special day · Saitan ♥</p>' +
      "</div>";

    document.body.appendChild(el);
    return el;
  }

  function updateClock() {
    var rem = targetMs() - Date.now();
    if (rem <= 0) {
      var d0 = document.getElementById("gateDays");
      var h0 = document.getElementById("gateHours");
      var m0 = document.getElementById("gateMins");
      var s0 = document.getElementById("gateSecs");
      if (d0) d0.textContent = "00";
      if (h0) h0.textContent = "00";
      if (m0) m0.textContent = "00";
      if (s0) s0.textContent = "00";
      completeUnlock(false, "timer");
      return;
    }

    var totalSec = Math.floor(rem / 1000);
    var days = Math.floor(totalSec / 86400);
    var hrs = Math.floor((totalSec % 86400) / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;

    var dEl = document.getElementById("gateDays");
    var hEl = document.getElementById("gateHours");
    var mEl = document.getElementById("gateMins");
    var sEl = document.getElementById("gateSecs");
    if (dEl) dEl.textContent = pad2(days);
    if (hEl) hEl.textContent = pad2(hrs);
    if (mEl) mEl.textContent = pad2(mins);
    if (sEl) sEl.textContent = pad2(secs);
  }

  function completeUnlock(fromGesture, reason) {
    if (unlocked) return;
    unlocked = true;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (reason === "password") {
      markSessionUnlock();
    }
    document.body.classList.remove("gate-locked");

    if (gateEl) {
      gateEl.classList.add("is-unlocking");
      setTimeout(function () {
        if (gateEl) gateEl.hidden = true;
      }, 720);
    }

    if (typeof onUnlockCb === "function") {
      onUnlockCb({ fromGesture: Boolean(fromGesture), reason: reason || "auto" });
    }
  }

  function bindGateEvents() {
    if (!gateEl) return;
    var form = gateEl.querySelector("#gatePassForm");
    var input = gateEl.querySelector("#gatePassInput");
    var errEl = gateEl.querySelector("#gateErrorMsg");
    var peekBtn = gateEl.querySelector("#gateTogglePeek");
    var card = gateEl.querySelector(".gate-card");

    if (peekBtn && input) {
      peekBtn.addEventListener("click", function () {
        var showing = input.type === "text";
        input.type = showing ? "password" : "text";
        peekBtn.textContent = showing ? "Show password" : "Hide password";
      });
    }

    if (form && input) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var entered = normalizePass(input.value);
        if (entered === SECRET_PHRASE) {
          if (errEl) errEl.hidden = true;
          completeUnlock(true, "password");
          return;
        }
        if (errEl) {
          errEl.textContent =
            "Aree nahi yaar, ye galat hai! Chhota sa hint: aapka pyaara childhood nickname 😉";
          errEl.hidden = false;
        }
        if (card) {
          card.classList.remove("is-shaking");
          void card.offsetWidth;
          card.classList.add("is-shaking");
        }
        input.select();
      });
    }
  }

  function init(options) {
    onUnlockCb = options && typeof options.onUnlock === "function" ? options.onUnlock : null;

    if (isUnlocked()) {
      unlocked = true;
      document.body.classList.remove("gate-locked");
      var existing = document.getElementById("birthdayLockGate");
      if (existing) existing.hidden = true;
      return { locked: false };
    }

    gateEl = buildGateDom();
    gateEl.hidden = false;
    gateEl.classList.remove("is-unlocking");
    document.body.classList.add("gate-locked");
    bindGateEvents();
    updateClock();
    timerId = setInterval(updateClock, 1000);
    return { locked: true };
  }

  ns.BirthdayGate = {
    init: init,
    isUnlocked: isUnlocked,
    getUnlockIso: function () {
      return UNLOCK_ISO;
    },
  };
})(window.RiddhuApp = window.RiddhuApp || {});
