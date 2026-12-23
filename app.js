/**
 * ============================================================================
 * app.js — Top-Level View Router, Audio Pill Binder & Online Fonts Loader
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var currentView = "home";
  var viewInitialized = false;

  function loadGoogleFontsIfOnline() {
    var proto = window.location && window.location.protocol;
    var online = typeof navigator === "undefined" || navigator.onLine !== false;
    if ((proto === "http:" || proto === "https:") && online) {
      if (document.getElementById("riddhuGoogleFonts")) return;
      var link = document.createElement("link");
      link.id = "riddhuGoogleFonts";
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,400;1,500&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap";
      document.head.appendChild(link);
    }
  }

  function formatMmSs(sec) {
    var n = Math.max(0, Math.floor(Number(sec) || 0));
    var mins = Math.floor(n / 60);
    var rem = n % 60;
    return mins + ":" + (rem < 10 ? "0" + rem : String(rem));
  }

  function renderAudioPill(audioState) {
    var pill = document.getElementById("audioPill");
    var playIcon = document.getElementById("audioPlayIcon");
    var titleEl = document.getElementById("audioSongTitle");
    var artistEl = document.getElementById("audioSongArtist");
    var moodEl = document.getElementById("audioSongMood");
    var chorusEl = document.getElementById("audioChorusBadge");
    var hintEl = document.getElementById("audioStatusHint");
    var muteBtn = document.getElementById("audioMuteBtn");
    var muteIcon = document.getElementById("audioMuteIcon");
    var muteLabel = document.getElementById("audioMuteLabel");
    var rituneLink = document.getElementById("audioRituneLink");

    var song = audioState.song;
    if (pill) {
      pill.classList.toggle("is-playing", Boolean(audioState.isPlaying));
    }
    if (playIcon) {
      playIcon.textContent = audioState.isPlaying ? "⏸" : "▶";
    }
    if (titleEl) {
      titleEl.textContent = song ? song.title : "No Track Selected";
    }
    if (artistEl) {
      artistEl.textContent = song && song.artist ? song.artist : "";
    }
    if (moodEl) {
      moodEl.textContent = song && song.mood ? song.mood : "Chorus";
    }
    if (chorusEl) {
      if (song && song.endAt && Number(song.endAt) > Number(song.startAt || 0)) {
        chorusEl.textContent = formatMmSs(song.startAt) + "–" + formatMmSs(song.endAt);
      } else {
        chorusEl.textContent = "Chorus Clip";
      }
    }
    if (hintEl) {
      hintEl.textContent = audioState.statusText || "";
    }
    if (muteBtn) {
      muteBtn.setAttribute("aria-pressed", audioState.muted ? "true" : "false");
    }
    if (muteIcon) {
      muteIcon.textContent = audioState.muted ? "🔇" : "♪";
    }
    if (muteLabel) {
      muteLabel.textContent = audioState.muted ? "Muted" : "On";
    }
    if (rituneLink) {
      var showLink = Boolean(audioState.showRituneLink && song && song.rituneUrl);
      rituneLink.hidden = !showLink;
      if (showLink && song && song.rituneUrl) {
        rituneLink.href = song.rituneUrl;
      }
    }

    if (ns.NightMode && typeof ns.NightMode.setSongPlaying === "function") {
      ns.NightMode.setSongPlaying(currentView === "night" && audioState.isPlaying);
    }
  }

  function setView(viewName, options) {
    var target = viewName === "day" || viewName === "night" ? viewName : "home";
    var fromGesture = Boolean(options && options.fromGesture);

    if (viewInitialized && target === currentView) {
      return;
    }

    if (ns.AudioManager) {
      ns.AudioManager.stopCurrent();
      if (fromGesture) {
        ns.AudioManager.unlockFromGesture();
      }
    }
    if (ns.RiddhuAlbum && typeof ns.RiddhuAlbum.stop === "function") {
      ns.RiddhuAlbum.stop();
    }

    if (viewInitialized) {
      if (currentView === "day" && ns.DayMode && typeof ns.DayMode.unmount === "function") {
        ns.DayMode.unmount();
      }
      if (currentView === "night" && ns.NightMode && typeof ns.NightMode.unmount === "function") {
        ns.NightMode.unmount();
      }
    }

    currentView = target;
    viewInitialized = true;

    var htmlEl = document.documentElement;
    htmlEl.setAttribute("data-view", target);
    htmlEl.setAttribute("data-theme", target);

    var homeView = document.getElementById("homeView");
    var dayView = document.getElementById("dayView");
    var nightView = document.getElementById("nightView");

    if (homeView) homeView.hidden = target !== "home";
    if (dayView) dayView.hidden = target !== "day";
    if (nightView) nightView.hidden = target !== "night";

    var navBtns = document.querySelectorAll(".nav-pill[data-view-target]");
    navBtns.forEach(function (btn) {
      var active = btn.getAttribute("data-view-target") === target;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (target === "home") {
      if (ns.AudioManager && (!ns.BirthdayGate || ns.BirthdayGate.isUnlocked())) {
        ns.AudioManager.activateTrack("home-gallery");
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    } else if (target === "day") {
      if (ns.DayMode && typeof ns.DayMode.mount === "function") {
        ns.DayMode.mount();
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    } else if (target === "night") {
      if (ns.NightMode && typeof ns.NightMode.mount === "function") {
        ns.NightMode.mount();
      }
    }
  }

  function bindGlobalControls() {
    var navTargets = document.querySelectorAll("[data-view-target]");
    navTargets.forEach(function (el) {
      el.addEventListener("click", function () {
        var target = el.getAttribute("data-view-target");
        setView(target, { fromGesture: true });
      });
    });

    var playPauseBtn = document.getElementById("audioPlayPauseBtn");
    if (playPauseBtn) {
      playPauseBtn.addEventListener("click", function () {
        if (ns.RiddhuAlbum && typeof ns.RiddhuAlbum.stop === "function") {
          ns.RiddhuAlbum.stop();
        }
        if (ns.AudioManager) {
          ns.AudioManager.togglePlayPause();
        }
      });
    }

    var muteBtn = document.getElementById("audioMuteBtn");
    if (muteBtn) {
      muteBtn.addEventListener("click", function () {
        if (ns.AudioManager) {
          ns.AudioManager.toggleMute();
        }
      });
    }

    var unlockEvents = ["pointerdown", "touchstart", "click", "keydown"];
    var onFirstGesture = function (e) {
      // Do not unlock music while birthday gate is locked or when tapping album controls
      if (ns.BirthdayGate && typeof ns.BirthdayGate.isUnlocked === "function" && !ns.BirthdayGate.isUnlocked()) {
        return;
      }
      if (e && e.target && e.target.closest && e.target.closest("#homeAlbumMount")) {
        return;
      }
      if (e && e.target && e.target.closest && e.target.closest("#birthdayLockGate")) {
        return;
      }
      unlockEvents.forEach(function (evName) {
        document.removeEventListener(evName, onFirstGesture, true);
      });
      if (ns.AudioManager) {
        var st = ns.AudioManager.getState();
        ns.AudioManager.unlockFromGesture();
        if (!st.isPlaying && !st.muted && st.trackId) {
          ns.AudioManager.activateTrack(st.trackId, { force: true });
        }
      }
    };
    unlockEvents.forEach(function (evName) {
      document.addEventListener(evName, onFirstGesture, { capture: true, passive: true });
    });

    window.addEventListener("online", function () {
      loadGoogleFontsIfOnline();
      if (ns.AudioManager) {
        var st = ns.AudioManager.getState();
        if (st.trackId && !st.isPlaying && !st.muted) {
          ns.AudioManager.activateTrack(st.trackId, { force: true });
        }
      }
    });

    window.addEventListener("offline", function () {
      if (ns.AudioManager) {
        var st = ns.AudioManager.getState();
        if (st.source === "youtube" && st.trackId) {
          ns.AudioManager.activateTrack(st.trackId, { force: true });
        }
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (!ns.AudioManager) return;
      var st = ns.AudioManager.getState();
      if (document.hidden) {
        ns.AudioManager.stopCurrent();
      } else if (st.trackId && st.unlocked && !st.muted) {
        ns.AudioManager.activateTrack(st.trackId, { force: true });
      }
    });
  }

  function initApp() {
    loadGoogleFontsIfOnline();

    var manifest = window.RiddhuManifest || {
      galleryPhotos: [],
      dayChapters: [],
      nightChapters: [],
      songs: {},
    };

    if (ns.AudioManager) {
      ns.AudioManager.init(manifest);
      ns.AudioManager.subscribe(renderAudioPill);
    }

    var homeView = document.getElementById("homeView");
    var dayView = document.getElementById("dayView");
    var nightView = document.getElementById("nightView");

    if (ns.Gallery && typeof ns.Gallery.init === "function") {
      ns.Gallery.init(homeView, manifest, {
        onNavigate: function (viewName) {
          setView(viewName, { fromGesture: true });
        },
        onSectionChange: function (songId) {
          if (currentView === "home" && songId && ns.AudioManager) {
            ns.AudioManager.activateTrack(songId);
          }
        },
      });
    }

    var albumMount = document.getElementById("homeAlbumMount");
    if (albumMount && ns.RiddhuAlbum && typeof ns.RiddhuAlbum.init === "function") {
      ns.RiddhuAlbum.init(albumMount, manifest);
    }

    if (ns.DayMode && typeof ns.DayMode.init === "function") {
      ns.DayMode.init(dayView, manifest, {
        onChapterActive: function (chapter) {
          if (currentView === "day" && chapter && chapter.songId && ns.AudioManager) {
            ns.AudioManager.activateTrack(chapter.songId);
          }
        },
      });
    }

    if (ns.NightMode && typeof ns.NightMode.init === "function") {
      ns.NightMode.init(nightView, manifest, {
        onChapterActive: function (chapter) {
          if (currentView === "night" && chapter && chapter.songId && ns.AudioManager) {
            ns.AudioManager.activateTrack(chapter.songId);
          }
        },
      });
    }

    bindGlobalControls();
    setView("home", { fromGesture: false });

    if (ns.BirthdayGate && typeof ns.BirthdayGate.init === "function") {
      var gateRes = ns.BirthdayGate.init({
        onUnlock: function (info) {
          if (ns.AudioManager) {
            if (info && info.fromGesture) {
              ns.AudioManager.unlockFromGesture();
            }
            ns.AudioManager.activateTrack("home-gallery", { force: true });
          }
          window.scrollTo({ top: 0, behavior: "auto" });
        },
      });
      if (!gateRes.locked && ns.AudioManager) {
        ns.AudioManager.activateTrack("home-gallery");
      }
    }
  }

  ns.Router = {
    setView: setView,
    getView: function () {
      return currentView;
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})(window.RiddhuApp = window.RiddhuApp || {});
