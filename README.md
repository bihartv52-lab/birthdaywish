# For Riddhu — 19th Birthday Story (Dec 24, 2026)

A personal, offline-ready birthday gift web experience featuring:
1. **Home Art Gallery** (`#homeView`) — showcasing Riddhu's uploaded photos with effortless expansion.
2. **Day Story** (`#dayView`) — a continuously scrollable story journey preserving every memory, timestamp, and quote leading to her 19th birthday.
3. **Night Diamonds** (`#nightView`) — the pure `#000000` starry sky, half moon, diamond-pixel story illustrations, and diamond-pixel portrait of Riddhu.

---

## 1. Opening the Gift (`file://` vs `http://`)

- **Offline / Double-click (`file://`):** Simply double-click `index.html`. All gallery photos, Day Story chapters, Night Diamonds visuals, and any local MP3 clips in `assets/songs/` work with zero internet connection and zero console errors.
- **Local Server (`http://`) for Online Chorus Streaming:** To enable YouTube chorus streaming fallback and **Listen on RiTune ↗** links when `assets/songs/` is empty, serve the folder locally:
  ```powershell
  python -m http.server 8080
  ```
  Then open `http://localhost:8080` in Chrome or Edge.

---

## 2. Adding More Photos Effortlessly

1. Drop new `.jpg`, `.jpeg`, `.png`, or `.webp` photos into `assets/`.
   *(Note: `assets/riddhu-portrait.jpg` is reserved for Night Mode and excluded from the gallery automatically.)*
2. Run the manifest sync script:
   ```powershell
   python scripts/sync-assets.py
   ```
3. `scripts/sync-assets.py` reads image dimensions and EXIF orientation via Pillow and registers new photos in `media-manifest.js` without modifying HTML or CSS. Any custom `title`, `caption`, `era`, `focal`, or `rotateDeg` you edit in `media-manifest.js` is preserved on future runs.

### Orientation Convention (`rotateDeg`)
`rotateDeg` uses standard **clockwise CSS/Canvas degrees** (`0`, `90`, `180`, `270`). For example, `assets/photo_2026-12-23_13-25-01.jpg` is stored rotated 90° clockwise in raw pixels (head pointing right), so `media-manifest.js` sets `"rotateDeg": 270` (`-90deg`) and `"aspect": "16:9"` to display her upright.

---

## 3. Adding & Trimming Bollywood Songs (Chorus Clips)

`AudioManager` checks `localFile` in `media-manifest.js` for each track slot:
- `home-gallery` — *Tera Hone Laga Hoon*
- `chapter-1` — *Pehli Nazar Mein*
- `chapter-2` — *Agar Tum Saath Ho*
- `chapter-3` — *Tera Ban Jaunga*
- `chapter-4` — *Tum Se Hi*
- `chapter-5` — *Raataan Lambiyan*
- `chapter-6` — *Shayad*
- `chapter-7` — *Kesariya*

### Auto-Detect Loudest Chorus & Trim to 192kbps MP3 (`ffmpeg`)
Use `scripts/trim-chorus.ps1` (uses `ffmpeg.exe` from `PATH` or WinGet `Gyan.FFmpeg`) to extract a smooth ~32s normalized chorus clip directly into `assets/songs/` and update `media-manifest.js`:

```powershell
# Auto-detect loudest chorus window and sync manifest
powershell -ExecutionPolicy Bypass -File scripts/trim-chorus.ps1 -InputFile "C:\Music\pehli-nazar.mp3" -OutputName "chapter-1" -Sync

# Or specify exact start and end timestamps (seconds)
powershell -ExecutionPolicy Bypass -File scripts/trim-chorus.ps1 -InputFile "C:\Music\kesariya.mp3" -OutputName "chapter-7" -Start 58 -End 94 -Sync
```

If you copy already-trimmed `.mp3` / `.m4a` / `.wav` / `.ogg` files directly into `assets/songs/` (named `home-gallery.mp3`, `chapter-1.mp3` … `chapter-7.mp3`), run:
```powershell
python scripts/sync-assets.py
```

---

## 4. Adding the Jan 26 (3:06 AM) Video Recording

Drop the saved video file into `assets/` as `jan26-306am.mp4` (or `.webm` / `.mov`) and run:
```powershell
python scripts/sync-assets.py
```
This automatically links the video to Chapter V (`day-5` / `jan-26`) in `media-manifest.js`.

---

## 5. Project File Map

| File | Purpose |
|---|---|
| `index.html` | Multi-view app shell (`#homeView`, `#dayView`, `#nightView`), top nav & audio pill |
| `style.css` | Theme tokens, responsive layout, strictly scoped `#nightView` rules |
| `portrait-data.js` | Embedded base64 portrait (`window.RIDDHU_PORTRAIT_DATA_URL`, read-only) |
| `media-manifest.js` | Single source of truth for photos, Day/Night chapters, and song metadata |
| `audio-manager.js` | Zero-404 per-view/per-chapter audio controller (local MP3 + online YouTube/RiTune) |
| `gallery.js` | Home Art Gallery module (`window.RiddhuApp.Gallery`) |
| `riddhu-album.js` | **Songs Sung by Riddhu** spinning vinyl album + offline IndexedDB uploader (`window.RiddhuApp.RiddhuAlbum`) |
| `day-mode.js` | Continuous scrollable Day Story module (`window.RiddhuApp.DayMode`) |
| `night-mode.js` | Preserved Night Diamonds canvas engine (`window.RiddhuApp.NightMode`) |
| `app.js` | Top-level view router, audio pill UI subscriber, online font loader |
| `scripts/sync-assets.py` | Idempotent Python asset scanner updating `media-manifest.js` |
| `scripts/trim-chorus.ps1` | PowerShell + FFmpeg chorus detector/trimmer to 192kbps MP3 |
