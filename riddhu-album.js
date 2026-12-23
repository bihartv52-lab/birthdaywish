/**
 * ============================================================================
 * RiddhuAlbum — "Songs Sung by Riddhu" Vinyl Music Album + Future Song Uploader
 * ============================================================================
 * - Showcases Riddhu's own recorded songs from window.RiddhuManifest.albumTracks
 *   (and auto-loads any files in assets/songs/ synced via scripts/sync-assets.py)
 * - Spinning vinyl player with center portrait label, scrub bar, prev/next,
 *   live elapsed/duration clock, and animated equalizer bars
 * - Supports future in-browser audio uploads (.mp3, .m4a, .wav, .ogg, .opus, .aac)
 *   persisted offline in IndexedDB (with graceful in-memory ObjectURL fallback)
 * - Coordinates cleanly with AudioManager so two tracks never overlap
 * ============================================================================
 */
(function (ns) {
  "use strict";

  var DB_NAME = "riddhu_music_album_v1";
  var STORE_NAME = "uploaded_tracks";

  var mountEl = null;
  var manifestRef = null;
  var builtInTracks = [];
  var uploadedTracks = []; // { id, title, dateLabel, note, blob, url, durationSec, isUploaded: true }
  var currentTrackId = null;
  var audioEl = null;
  var isPlaying = false;
  var statusNote = "";
  var dbPromise = null;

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

  function formatSec(sec) {
    var n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) return "--:--";
    var total = Math.floor(n);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ":" + (s < 10 ? "0" + s : String(s));
  }

  function cleanUploadTitle(filename) {
    return String(filename || "New Song")
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim() || "New Song";
  }

  function getAllTracks() {
    return builtInTracks.concat(uploadedTracks);
  }

  function findTrackIndex(id) {
    var all = getAllTracks();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return i;
    }
    return -1;
  }

  function findTrack(id) {
    var idx = findTrackIndex(id);
    return idx >= 0 ? getAllTracks()[idx] : null;
  }

  /* ------------------------------------------------------------------------
     IndexedDB Persistence for User-Uploaded Songs
     ------------------------------------------------------------------------ */
  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof window.indexedDB === "undefined") {
      return Promise.resolve(null);
    }
    dbPromise = new Promise(function (resolve) {
      try {
        var req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };
        req.onsuccess = function (e) {
          resolve(e.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function loadPersistedUploads() {
    return openDb().then(function (db) {
      if (!db) return [];
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, "readonly");
          var store = tx.objectStore(STORE_NAME);
          var req = store.getAll();
          req.onsuccess = function () {
            var rows = Array.isArray(req.result) ? req.result : [];
            resolve(
              rows
                .filter(function (r) {
                  return r && r.blob;
                })
                .map(function (r) {
                  return {
                    id: r.id,
                    title: r.title || "Uploaded Track",
                    dateLabel: r.dateLabel || "Uploaded by you",
                    note: r.note || "Added to Riddhu's private album ♥",
                    src: URL.createObjectURL(r.blob),
                    durationSec: Number(r.durationSec) || 0,
                    isUploaded: true,
                    createdAt: r.createdAt || 0,
                  };
                })
                .sort(function (a, b) {
                  return (a.createdAt || 0) - (b.createdAt || 0);
                })
            );
          };
          req.onerror = function () {
            resolve([]);
          };
        } catch (_) {
          resolve([]);
        }
      });
    });
  }

  function saveUploadRecord(record) {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = function () {
            resolve(true);
          };
          tx.onerror = function () {
            resolve(false);
          };
        } catch (_) {
          resolve(false);
        }
      });
    });
  }

  function deleteUploadRecord(id) {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = function () {
            resolve(true);
          };
          tx.onerror = function () {
            resolve(false);
          };
        } catch (_) {
          resolve(false);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Playback Control (Isolated from AudioManager so zero track collisions)
     ------------------------------------------------------------------------ */
  function ensureAudioEl() {
    if (audioEl) return audioEl;
    audioEl = new Audio();
    audioEl.preload = "metadata";
    audioEl.volume = 0.88;

    audioEl.addEventListener("timeupdate", updateProgressUi);
    audioEl.addEventListener("loadedmetadata", updateProgressUi);
    audioEl.addEventListener("ended", function () {
      var all = getAllTracks();
      if (all.length > 1) {
        stepTrack(1);
      } else {
        isPlaying = false;
        updatePlaybackUi();
      }
    });
    audioEl.addEventListener("pause", function () {
      isPlaying = false;
      updatePlaybackUi();
    });
    audioEl.addEventListener("play", function () {
      isPlaying = true;
      updatePlaybackUi();
    });
    audioEl.addEventListener("error", function () {
      isPlaying = false;
      statusNote = "Could not decode this audio format in your browser.";
      updatePlaybackUi();
    });
    return audioEl;
  }

  function stop() {
    if (audioEl) {
      try {
        audioEl.pause();
      } catch (_) {}
    }
    isPlaying = false;
    updatePlaybackUi();
  }

  function playTrack(id) {
    var track = findTrack(id);
    if (!track) return;

    if (ns.AudioManager && typeof ns.AudioManager.stopCurrent === "function") {
      ns.AudioManager.stopCurrent();
    }

    var el = ensureAudioEl();
    if (currentTrackId === id && el.src) {
      if (!el.paused) {
        el.pause();
        return;
      }
      el.play()
        .then(function () {
          statusNote = "";
          isPlaying = true;
          updatePlaybackUi();
        })
        .catch(function () {
          statusNote = "Tap play again to allow audio in your browser.";
          isPlaying = false;
          updatePlaybackUi();
        });
      return;
    }

    currentTrackId = id;
    statusNote = "";
    el.src = track.src;
    el.currentTime = 0;
    el.play()
      .then(function () {
        isPlaying = true;
        updatePlaybackUi();
      })
      .catch(function () {
        statusNote = "Tap play to listen to this track.";
        isPlaying = false;
        updatePlaybackUi();
      });
    updatePlaybackUi();
  }

  function togglePlayCurrent() {
    var all = getAllTracks();
    if (!all.length) return;
    if (!currentTrackId) {
      playTrack(all[0].id);
      return;
    }
    playTrack(currentTrackId);
  }

  function stepTrack(delta) {
    var all = getAllTracks();
    if (!all.length) return;
    var idx = findTrackIndex(currentTrackId);
    if (idx < 0) idx = 0;
    else idx = (idx + delta + all.length) % all.length;
    playTrack(all[idx].id);
  }

  /* ------------------------------------------------------------------------
     Upload Handler
     ------------------------------------------------------------------------ */
  function handleFileUpload(fileList) {
    if (!fileList || !fileList.length) return;
    var files = Array.prototype.slice.call(fileList);
    var addedCount = 0;
    var chain = Promise.resolve();

    files.forEach(function (file) {
      if (!file) return;
      chain = chain.then(function () {
        var id = "upload-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
        var title = cleanUploadTitle(file.name);
        var today = new Date();
        var dateLabel = today.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        var blobUrl = URL.createObjectURL(file);
        var rec = {
          id: id,
          title: title,
          dateLabel: "Uploaded · " + dateLabel,
          note: "Added straight to Riddhu's private album ♥",
          blob: file,
          durationSec: 0,
          createdAt: Date.now(),
        };

        return saveUploadRecord(rec).then(function (saved) {
          uploadedTracks.push({
            id: id,
            title: title,
            dateLabel: rec.dateLabel,
            note: saved
              ? rec.note
              : "Added to listen right now ♥",
            src: blobUrl,
            durationSec: 0,
            isUploaded: true,
            createdAt: rec.createdAt,
          });
          addedCount += 1;
        });
      });
    });

    chain.then(function () {
      if (addedCount > 0) {
        statusNote =
          addedCount === 1
            ? "Added 1 new song to Riddhu's album ♥"
            : "Added " + addedCount + " new songs to Riddhu's album ♥";
        renderAlbum();
      }
    });
  }

  function removeUploadedTrack(id) {
    if (currentTrackId === id) {
      stop();
      currentTrackId = null;
      if (audioEl) {
        audioEl.removeAttribute("src");
        try {
          audioEl.load();
        } catch (_) {}
      }
    }
    uploadedTracks = uploadedTracks.filter(function (t) {
      if (t.id === id) {
        try {
          URL.revokeObjectURL(t.src);
        } catch (_) {}
        return false;
      }
      return true;
    });
    deleteUploadRecord(id).then(function () {
      statusNote = "Removed uploaded song from this browser.";
      renderAlbum();
    });
  }

  /* ------------------------------------------------------------------------
     DOM Rendering & Fast UI Updates
     ------------------------------------------------------------------------ */
  function updateProgressUi() {
    if (!mountEl || !audioEl) return;
    var scrub = mountEl.querySelector("#albumScrub");
    var curEl = mountEl.querySelector("#albumTimeCur");
    var durEl = mountEl.querySelector("#albumTimeDur");
    var cur = Number(audioEl.currentTime) || 0;
    var track = findTrack(currentTrackId);
    var dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0
      ? audioEl.duration
      : (track && track.durationSec) || 0;
    if (scrub) {
      scrub.value = dur > 0 ? String(Math.min(100, (cur / dur) * 100)) : "0";
    }
    if (curEl) curEl.textContent = formatSec(cur);
    if (durEl) durEl.textContent = formatSec(dur);
  }

  function updatePlaybackUi() {
    if (!mountEl) return;
    var shell = mountEl.querySelector(".album-shell");
    var playBtn = mountEl.querySelector("#albumPlayBtn");
    var nowTitle = mountEl.querySelector("#albumNowTitle");
    var nowSub = mountEl.querySelector("#albumNowSub");
    var statusEl = mountEl.querySelector("#albumStatusMsg");
    var active = findTrack(currentTrackId) || getAllTracks()[0] || null;

    if (shell) shell.classList.toggle("is-playing", isPlaying);
    if (playBtn) {
      playBtn.textContent = isPlaying ? "⏸" : "▶";
      playBtn.setAttribute("aria-label", isPlaying ? "Pause song" : "Play song");
    }
    if (nowTitle) nowTitle.textContent = active ? active.title : "No Track Yet";
    if (nowSub) nowSub.textContent = active ? active.dateLabel : "Upload a song to begin";
    if (statusEl) {
      statusEl.textContent = statusNote;
      statusEl.hidden = !statusNote;
    }

    mountEl.querySelectorAll(".album-track-row").forEach(function (row) {
      var rid = row.getAttribute("data-track-id");
      var isAct = rid === currentTrackId;
      row.classList.toggle("is-active", isAct);
      row.classList.toggle("is-playing", isAct && isPlaying);
      var btn = row.querySelector(".album-row-play");
      if (btn) btn.textContent = isAct && isPlaying ? "⏸" : "▶";
    });
    updateProgressUi();
  }

  function renderAlbum() {
    if (!mountEl) return;
    var all = getAllTracks();
    var active = findTrack(currentTrackId) || all[0] || null;
    if (!currentTrackId && active) currentTrackId = active.id;

    var coverSrc = "assets/photo_2026-12-23_13-24-51.jpg";
    var rowsHtml = all
      .map(function (tr, idx) {
        var num = idx + 1 < 10 ? "0" + (idx + 1) : String(idx + 1);
        var isAct = tr.id === currentTrackId;
        var badge = tr.isUploaded
          ? '<span class="album-badge album-badge-up">Uploaded</span>'
          : tr.isVoiceNote
            ? '<span class="album-badge">Voice Note</span>'
            : '<span class="album-badge">Sung by Riddhu</span>';
        var delBtn = tr.isUploaded
          ? '<button type="button" class="album-del-btn" data-remove-track="' + escapeHtml(tr.id) + '" aria-label="Remove ' + escapeHtml(tr.title) + '">×</button>'
          : "";
        return (
          '<div class="album-track-row' +
          (isAct ? " is-active" : "") +
          (isAct && isPlaying ? " is-playing" : "") +
          '" data-track-id="' + escapeHtml(tr.id) + '">' +
          '  <button type="button" class="album-row-play" data-play-track="' + escapeHtml(tr.id) + '" aria-label="Play ' + escapeHtml(tr.title) + '">' + (isAct && isPlaying ? "⏸" : "▶") + "</button>" +
          '  <div class="album-row-info" data-play-track="' + escapeHtml(tr.id) + '" role="button" tabindex="0">' +
          '    <div class="album-row-title-line">' +
          '      <span class="album-row-num">' + num + "</span>" +
          '      <strong class="album-row-title">' + escapeHtml(tr.title) + "</strong>" +
          badge +
          "    </div>" +
          '    <p class="album-row-note">' + escapeHtml(tr.note || tr.dateLabel) + "</p>" +
          "  </div>" +
          '  <div class="album-row-right">' +
          '    <span class="song-bars" aria-hidden="true"><i></i><i></i><i></i></span>' +
          '    <span class="album-row-dur">' + escapeHtml(formatSec(tr.durationSec)) + "</span>" +
          delBtn +
          "  </div>" +
          "</div>"
        );
      })
      .join("");

    mountEl.innerHTML =
      '<div class="album-shell' + (isPlaying ? " is-playing" : "") + '">' +
      '  <div class="album-header">' +
      '    <div>' +
      '      <span class="section-eyebrow">✦ Aapki Awaaz · Mere Liye</span>' +
      '      <h2 class="section-heading">Riddhu’s Voice — Our Favourite Album</h2>' +
      '      <p class="section-sub">Aap jo bhi gaati ho na, sach mein dil ko bohot sukoon milta hai. Jab bhi mann kare, apna koi naya gaana yahan add kar dena ♥</p>' +
      "    </div>" +
      '    <div class="album-upload-wrap">' +
      '      <input type="file" id="albumUploadInput" accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.aac" multiple hidden />' +
      '      <button type="button" id="albumUploadBtn" class="cta-btn cta-btn-day">＋ Upload Song</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="album-grid">' +
      '    <div class="album-deck">' +
      '      <div class="vinyl-stage" aria-hidden="true">' +
      '        <div class="vinyl-disc">' +
      '          <div class="vinyl-grooves"></div>' +
      '          <img class="vinyl-label" src="' + safeAttrUrl(coverSrc) + '" alt="" style="object-position:50% 28%;" />' +
      '          <span class="vinyl-hole"></span>' +
      "        </div>" +
      '        <div class="vinyl-arm"></div>' +
      "      </div>" +
      '      <div class="album-now-playing">' +
      '        <span class="album-np-label">Now Playing · ' + all.length + ' Track' + (all.length === 1 ? "" : "s") + "</span>" +
      '        <h3 id="albumNowTitle">' + escapeHtml(active ? active.title : "Add a track") + "</h3>" +
      '        <p id="albumNowSub">' + escapeHtml(active ? active.dateLabel : "") + "</p>" +
      "      </div>" +
      '      <div class="album-scrub-wrap">' +
      '        <span id="albumTimeCur">0:00</span>' +
      '        <input type="range" id="albumScrub" class="album-scrub" min="0" max="100" step="0.2" value="0" aria-label="Seek track position" />' +
      '        <span id="albumTimeDur">' + escapeHtml(formatSec(active ? active.durationSec : 0)) + "</span>" +
      "      </div>" +
      '      <div class="album-transport">' +
      '        <button type="button" id="albumPrevBtn" class="album-ctrl" aria-label="Previous track">⏮</button>' +
      '        <button type="button" id="albumPlayBtn" class="album-ctrl album-ctrl-main" aria-label="' + (isPlaying ? "Pause song" : "Play song") + '">' + (isPlaying ? "⏸" : "▶") + "</button>" +
      '        <button type="button" id="albumNextBtn" class="album-ctrl" aria-label="Next track">⏭</button>' +
      "      </div>" +
      '      <p id="albumStatusMsg" class="album-status-msg"' + (statusNote ? "" : " hidden") + ">" + escapeHtml(statusNote) + "</p>" +
      "    </div>" +
      '    <div class="album-tracklist-wrap">' +
      '      <div class="album-tracklist">' +
      (all.length
        ? rowsHtml
        : '<div class="gallery-empty">No songs yet — click <strong>＋ Upload Song</strong> to add her recordings.</div>') +
      "      </div>" +
      '      <p class="album-upload-hint">Haa, <strong>＋ Upload Song</strong> se aap future mein apne aur bhi gaane yahan seedha add karke sun sakti ho ♥</p>' +
      "    </div>" +
      "  </div>" +
      "</div>";

    bindEvents();
    updateProgressUi();
  }

  function bindEvents() {
    if (!mountEl) return;

    var upBtn = mountEl.querySelector("#albumUploadBtn");
    var upInput = mountEl.querySelector("#albumUploadInput");
    if (upBtn && upInput) {
      upBtn.addEventListener("click", function () {
        upInput.click();
      });
      upInput.addEventListener("change", function () {
        handleFileUpload(upInput.files);
        upInput.value = "";
      });
    }

    var playBtn = mountEl.querySelector("#albumPlayBtn");
    var prevBtn = mountEl.querySelector("#albumPrevBtn");
    var nextBtn = mountEl.querySelector("#albumNextBtn");
    var scrub = mountEl.querySelector("#albumScrub");

    if (playBtn) playBtn.addEventListener("click", togglePlayCurrent);
    if (prevBtn) prevBtn.addEventListener("click", function () { stepTrack(-1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { stepTrack(1); });
    if (scrub) {
      scrub.addEventListener("input", function () {
        if (!audioEl || !Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return;
        audioEl.currentTime = (Number(scrub.value) / 100) * audioEl.duration;
      });
    }

    mountEl.querySelectorAll("[data-play-track]").forEach(function (el) {
      el.addEventListener("click", function () {
        playTrack(el.getAttribute("data-play-track"));
      });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          playTrack(el.getAttribute("data-play-track"));
        }
      });
    });

    mountEl.querySelectorAll("[data-remove-track]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        removeUploadedTrack(btn.getAttribute("data-remove-track"));
      });
    });
  }

  function init(containerEl, manifest) {
    mountEl = containerEl;
    manifestRef = manifest || {};
    if (!mountEl) return;

    builtInTracks = Array.isArray(manifestRef.albumTracks)
      ? manifestRef.albumTracks.slice()
      : [];

    renderAlbum();

    loadPersistedUploads().then(function (saved) {
      if (saved && saved.length) {
        uploadedTracks = saved;
        renderAlbum();
      }
    });
  }

  ns.RiddhuAlbum = {
    init: init,
    stop: stop,
    playTrack: playTrack,
    getTracks: getAllTracks,
  };
})(window.RiddhuApp = window.RiddhuApp || {});
