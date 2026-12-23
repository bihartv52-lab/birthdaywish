/**
 * ============================================================================
 * AudioManager — Zero-404 Per-View / Per-Chapter Chorus Audio Controller
 * ============================================================================
 * - Calls stopCurrent() immediately on every track/view switch.
 * - Plays local MP3/audio clips via HTML5 <audio> ONLY when song.localFile != null.
 * - Supports adaptive chorus looping: full-clip loop if pre-trimmed, or [startAt, endAt].
 * - Over http(s):// when online and localFile === null, streams via YouTube IFrame API
 *   with clean error handling (100/101/150/153) + RiTune companion link.
 * - Over file:// or offline when localFile === null, emits a clean "offline-hint"
 *   without touching audio.src/audio.load() or injecting external scripts.
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var songsMap = {};
  var listeners = new Set();

  var _sessionId = 0;
  var activeAudio = null;
  var fadeTimer = null;
  var ytPollTimer = null;
  var ytPlayer = null;
  var ytApiPromise = null;
  var pendingTrackId = null;

  var state = {
    trackId: null,
    song: null,
    status: "idle", // idle | playing | paused | blocked | muted | offline-hint | streaming-unavailable
    source: "none", // none | local | youtube
    unlocked: false,
    muted: false,
    isPlaying: false,
    isOnline: true,
    isHttpProtocol: false,
    showRituneLink: false,
    statusText: "Tap ▶ to unlock music",
  };

  function isHttpProtocol() {
    var p = window.location && window.location.protocol;
    return p === "http:" || p === "https:";
  }

  function isOnlineNow() {
    return typeof navigator === "undefined" || navigator.onLine !== false;
  }

  function syncEnvironmentFlags() {
    state.isHttpProtocol = isHttpProtocol();
    state.isOnline = isOnlineNow();
  }

  function cloneState() {
    syncEnvironmentFlags();
    return {
      trackId: state.trackId,
      song: state.song,
      status: state.status,
      source: state.source,
      unlocked: state.unlocked,
      muted: state.muted,
      isPlaying: state.isPlaying,
      isOnline: state.isOnline,
      isHttpProtocol: state.isHttpProtocol,
      showRituneLink: state.showRituneLink,
      statusText: state.statusText,
    };
  }

  function emit() {
    var snap = cloneState();
    listeners.forEach(function (fn) {
      try {
        fn(snap);
      } catch (_) {}
    });
  }

  function clearTimers() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
    if (ytPollTimer) {
      clearInterval(ytPollTimer);
      ytPollTimer = null;
    }
  }

  function stopCurrent() {
    _sessionId += 1;
    clearTimers();

    if (activeAudio) {
      var oldAudio = activeAudio;
      activeAudio = null;
      try {
        oldAudio.pause();
      } catch (_) {}
      try {
        oldAudio.currentTime = 0;
      } catch (_) {}
    }

    if (ytPlayer) {
      try {
        if (typeof ytPlayer.stopVideo === "function") {
          ytPlayer.stopVideo();
        } else if (typeof ytPlayer.pauseVideo === "function") {
          ytPlayer.pauseVideo();
        }
      } catch (_) {}
    }

    if (state.isPlaying) {
      state.isPlaying = false;
      if (state.status === "playing") {
        state.status = state.muted ? "muted" : "paused";
      }
      emit();
    }
  }

  function fadeInLocalAudio(audio, targetVol, session) {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
    var currentVol = Math.min(targetVol, 0.45);
    try {
      audio.volume = currentVol;
    } catch (_) {}
    fadeTimer = setInterval(function () {
      if (session !== _sessionId || activeAudio !== audio || state.muted) {
        clearInterval(fadeTimer);
        fadeTimer = null;
        return;
      }
      currentVol = Math.min(targetVol, currentVol + 0.16);
      try {
        audio.volume = currentVol;
      } catch (_) {}
      if (currentVol >= targetVol) {
        clearInterval(fadeTimer);
        fadeTimer = null;
      }
    }, 30);
  }

  function ensureYtHostElement() {
    var host = document.getElementById("ytPlayerHost");
    if (!host) {
      host = document.createElement("div");
      host.id = "ytPlayerHost";
      host.setAttribute("aria-hidden", "true");
      host.style.cssText =
        "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;";
      var mount = document.createElement("div");
      mount.id = "ytPlayerMount";
      host.appendChild(mount);
      document.body.appendChild(host);
    }
    return document.getElementById("ytPlayerMount") || host;
  }

  function ensureYouTubeApi() {
    if (window.YT && typeof window.YT.Player === "function") {
      return Promise.resolve(window.YT);
    }
    if (!isHttpProtocol() || !isOnlineNow()) {
      return Promise.resolve(null);
    }
    if (ytApiPromise) {
      return ytApiPromise;
    }

    ytApiPromise = new Promise(function (resolve) {
      var settled = false;
      var finish = function (val) {
        if (settled) return;
        settled = true;
        resolve(val);
      };

      var prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof prevReady === "function") {
          try {
            prevReady();
          } catch (_) {}
        }
        finish(window.YT || null);
      };

      var existing = document.getElementById("riddhuYouTubeApiScript");
      if (!existing) {
        var tag = document.createElement("script");
        tag.id = "riddhuYouTubeApiScript";
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        tag.onerror = function () {
          finish(null);
        };
        document.head.appendChild(tag);
      }

      setTimeout(function () {
        if (window.YT && typeof window.YT.Player === "function") {
          finish(window.YT);
        } else {
          finish(null);
        }
      }, 6000);
    });

    return ytApiPromise;
  }

  function playLocalTrack(song, session) {
    var audio = new Audio();
    audio.preload = "auto";
    audio.volume = 0;
    activeAudio = audio;

    var started = false;
    var startAt = Number(song.startAt) || 0;
    var endAt = Number(song.endAt) || 0;
    var targetVol = song.volume != null ? Number(song.volume) : 0.72;
    var effStart = 0;
    var effEnd = 0;

    var computeBounds = function () {
      var dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      effStart = startAt > 0 && dur > startAt + 1 ? startAt : 0;
      effEnd = endAt > effStart && dur > 0 && endAt <= dur ? endAt : 0;
      audio.loop = !effEnd;
    };

    var enforceChorus = function () {
      if (session !== _sessionId || activeAudio !== audio) return;
      if (effEnd > 0 && audio.currentTime >= effEnd) {
        try {
          audio.currentTime = effStart;
        } catch (_) {}
      }
    };

    var attemptStart = function () {
      if (started || session !== _sessionId || activeAudio !== audio || state.muted) {
        return;
      }
      started = true;
      computeBounds();
      if (effStart > 0) {
        try {
          audio.currentTime = effStart;
        } catch (_) {}
      }
      var playPromise;
      try {
        playPromise = audio.play();
      } catch (syncErr) {
        playPromise = Promise.reject(syncErr);
      }
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(function () {
            if (session !== _sessionId || activeAudio !== audio) return;
            state.unlocked = true;
            pendingTrackId = null;
            state.isPlaying = true;
            state.status = "playing";
            state.source = "local";
            state.showRituneLink = false;
            state.statusText = "Playing local chorus";
            fadeInLocalAudio(audio, targetVol, session);
            emit();
          })
          .catch(function (err) {
            if (session !== _sessionId || activeAudio !== audio) return;
            state.isPlaying = false;
            state.source = "local";
            if (err && err.name === "NotAllowedError") {
              pendingTrackId = song.id;
              state.status = "blocked";
              state.statusText = "Tap ▶ to play chorus";
            } else {
              state.status = "paused";
              state.statusText = "Tap ▶ to play chorus";
            }
            emit();
          });
      }
    };

    audio.addEventListener("loadedmetadata", computeBounds);
    audio.addEventListener("canplay", attemptStart, { once: true });
    audio.addEventListener("timeupdate", enforceChorus);
    audio.addEventListener("seeked", enforceChorus);
    audio.addEventListener("ended", function () {
      if (session !== _sessionId || activeAudio !== audio || state.muted) return;
      try {
        audio.currentTime = effStart;
      } catch (_) {}
      var p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(function () {});
      }
    });

    audio.addEventListener(
      "error",
      function () {
        if (session !== _sessionId || activeAudio !== audio) return;
        activeAudio = null;
        state.isPlaying = false;
        if (isHttpProtocol() && isOnlineNow() && song.youtubeId) {
          playYouTubeTrack(song, session);
        } else {
          state.source = "none";
          state.status = "offline-hint";
          state.showRituneLink = false;
          state.statusText = "Tap ▶ whenever songs are ready ♥";
          emit();
        }
      },
      { once: true }
    );

    audio.src = song.localFile;
  }

  function startYouTubeLoopMonitor(song, session) {
    if (ytPollTimer) {
      clearInterval(ytPollTimer);
      ytPollTimer = null;
    }
    var startAt = Number(song.startAt) || 0;
    var endAt = Number(song.endAt) || 0;
    if (endAt <= startAt) return;

    ytPollTimer = setInterval(function () {
      if (session !== _sessionId || !ytPlayer || state.muted || !state.isPlaying) {
        return;
      }
      try {
        if (typeof ytPlayer.getCurrentTime === "function") {
          var t = ytPlayer.getCurrentTime();
          if (typeof t === "number" && t >= endAt) {
            ytPlayer.seekTo(startAt, true);
          }
        }
      } catch (_) {}
    }, 500);
  }

  function playYouTubeTrack(song, session) {
    state.source = "youtube";
    state.showRituneLink = Boolean(song.rituneUrl);
    state.status = "paused";
    state.statusText = "Loading chorus stream…";
    emit();

    ensureYouTubeApi().then(function (YT) {
      if (session !== _sessionId || state.muted) return;
      if (!YT || typeof YT.Player !== "function") {
        state.isPlaying = false;
        state.status = "streaming-unavailable";
        state.statusText = "Stream unavailable — Listen on RiTune ↗";
        emit();
        return;
      }

      var startAt = Number(song.startAt) || 0;
      var endAt = Number(song.endAt) || 0;
      var videoOpts = {
        videoId: song.youtubeId,
        startSeconds: startAt,
      };
      if (endAt > startAt) {
        videoOpts.endSeconds = endAt;
      }

      var handleYtState = function (event) {
        if (session !== _sessionId || state.muted) return;
        var YTState = window.YT && window.YT.PlayerState;
        if (!YTState) return;
        if (event.data === YTState.PLAYING) {
          state.isPlaying = true;
          state.status = "playing";
          state.source = "youtube";
          state.statusText = "Streaming chorus";
          startYouTubeLoopMonitor(song, session);
          emit();
        } else if (event.data === YTState.ENDED) {
          try {
            ytPlayer.seekTo(startAt, true);
            ytPlayer.playVideo();
          } catch (_) {}
        } else if (event.data === YTState.PAUSED) {
          state.isPlaying = false;
          state.status = "paused";
          state.statusText = "Paused — tap ▶ to resume";
          emit();
        }
      };

      var handleYtError = function () {
        if (session !== _sessionId) return;
        clearTimers();
        state.isPlaying = false;
        state.source = "youtube";
        state.status = "streaming-unavailable";
        state.showRituneLink = Boolean(song.rituneUrl);
        state.statusText = "Stream restricted — Listen on RiTune ↗";
        emit();
      };

      if (!ytPlayer) {
        var mountEl = ensureYtHostElement();
        try {
          ytPlayer = new YT.Player(mountEl, {
            height: "1",
            width: "1",
            videoId: song.youtubeId,
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              fs: 0,
              modestbranding: 1,
              rel: 0,
              start: Math.floor(startAt),
              end: endAt > startAt ? Math.floor(endAt) : undefined,
              origin: window.location.origin,
            },
            events: {
              onReady: function (ev) {
                if (session !== _sessionId || state.muted) return;
                try {
                  ev.target.setVolume(Math.round((song.volume != null ? song.volume : 0.72) * 100));
                  ev.target.loadVideoById(videoOpts);
                } catch (_) {}
              },
              onStateChange: handleYtState,
              onError: handleYtError,
            },
          });
        } catch (_) {
          handleYtError();
        }
      } else {
        try {
          ytPlayer.setVolume(Math.round((song.volume != null ? song.volume : 0.72) * 100));
          ytPlayer.loadVideoById(videoOpts);
        } catch (_) {
          handleYtError();
        }
      }
    });
  }

  function activateTrack(trackId, options) {
    var force = Boolean(options && options.force);
    if (trackId === state.trackId && state.isPlaying && !force) {
      return;
    }

    stopCurrent();

    var song = trackId ? songsMap[trackId] || null : null;
    state.trackId = trackId || null;
    state.song = song;

    if (!song) {
      state.status = "idle";
      state.source = "none";
      state.isPlaying = false;
      state.showRituneLink = false;
      state.statusText = "No song configured";
      emit();
      return;
    }

    var httpMode = isHttpProtocol();
    var online = isOnlineNow();

    if (state.muted) {
      state.status = "muted";
      state.source = "none";
      state.isPlaying = false;
      state.showRituneLink = Boolean(httpMode && online && !song.localFile && song.rituneUrl);
      state.statusText = "Music muted";
      emit();
      return;
    }

    var session = _sessionId;

    if (song.localFile && typeof song.localFile === "string") {
      playLocalTrack(song, session);
      return;
    }

    // song.localFile is null — strictly NEVER touch audio.src or audio.load()
    if (httpMode && online) {
      state.showRituneLink = Boolean(song.rituneUrl);
      if (!state.unlocked) {
        pendingTrackId = song.id;
        state.status = "blocked";
        state.source = "youtube";
        state.isPlaying = false;
        state.statusText = "Tap ▶ to stream chorus";
        emit();
        return;
      }
      if (song.youtubeId) {
        playYouTubeTrack(song, session);
      } else {
        state.status = "streaming-unavailable";
        state.source = "none";
        state.isPlaying = false;
        state.statusText = "Listen on RiTune ↗";
        emit();
      }
      return;
    }

    // file:// or offline with no local file
    state.source = "none";
    state.isPlaying = false;
    state.status = "offline-hint";
    state.showRituneLink = false;
    state.statusText = "Tap ▶ whenever songs are ready ♥";
    emit();
  }

  function unlockFromGesture() {
    var wasUnlocked = state.unlocked;
    state.unlocked = true;
    if (pendingTrackId && !state.muted && !state.isPlaying) {
      var target = pendingTrackId;
      pendingTrackId = null;
      activateTrack(target, { force: true });
      return;
    }
    if (!wasUnlocked) {
      emit();
    }
  }

  function togglePlayPause() {
    if (state.isPlaying) {
      stopCurrent();
      state.status = "paused";
      state.statusText = "Paused — tap ▶ to resume";
      emit();
      return;
    }

    state.unlocked = true;
    if (state.muted) {
      state.muted = false;
    }
    if (state.trackId) {
      activateTrack(state.trackId, { force: true });
    } else {
      emit();
    }
  }

  function toggleMute() {
    state.muted = !state.muted;
    if (state.muted) {
      stopCurrent();
      state.status = "muted";
      state.statusText = "Music muted";
      emit();
    } else {
      state.unlocked = true;
      if (state.trackId) {
        activateTrack(state.trackId, { force: true });
      } else {
        state.status = "idle";
        emit();
      }
    }
    return state.muted;
  }

  function init(manifest) {
    songsMap = (manifest && manifest.songs) || {};
    syncEnvironmentFlags();
    // Warm up local audio tracks quietly in background for instant chapter switching
    Object.keys(songsMap).forEach(function (k) {
      var s = songsMap[k];
      if (s && s.localFile) {
        try {
          var pre = new Audio();
          pre.preload = "auto";
          pre.src = s.localFile;
        } catch (_) {}
      }
    });
    emit();
  }

  ns.AudioManager = {
    init: init,
    unlockFromGesture: unlockFromGesture,
    activateTrack: activateTrack,
    stopCurrent: stopCurrent,
    togglePlayPause: togglePlayPause,
    toggleMute: toggleMute,
    isMuted: function () {
      return Boolean(state.muted);
    },
    getState: cloneState,
    subscribe: function (fn) {
      if (typeof fn !== "function") return function () {};
      listeners.add(fn);
      fn(cloneState());
      return function () {
        listeners.delete(fn);
      };
    },
  };
})(window.RiddhuApp = window.RiddhuApp || {});
