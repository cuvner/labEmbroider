# PEmbroider Web App — Local Setup (Teacher / IT)

This guide is for running the PEmbroider web app on a **local machine** (Mac/Windows/Linux) for classroom use.

It covers:
- Installing Processing + the `processing-java` CLI
- Installing Node dependencies
- Running the web server
- Testing from another machine on the same network

---

## 1) Install Processing

Processing is required because the renderer runs a Processing sketch using the PEmbroider library.

Download Processing here:

```text
https://processing.org/download
```

After installing, open Processing once so it can finish setup.

---

## 2) Ensure `processing-java` works (CLI)

### macOS
Processing includes a command-line tool at:

```text
/Applications/Processing.app/Contents/MacOS/processing-java
```

Test it:

```bash
/Applications/Processing.app/Contents/MacOS/processing-java --help
```

Optional: add an alias so you can run `processing-java` anywhere:

```bash
echo 'alias processing-java="/Applications/Processing.app/Contents/MacOS/processing-java"' >> ~/.zshrc
source ~/.zshrc
processing-java --help
```

### Windows / Linux
If `processing-java --help` doesn’t work, locate the Processing install folder and find `processing-java` inside it, then use the full path or set `PROCESSING_BIN` when running the server.

---

## 3) Install Node dependencies

From the project’s `web/` folder:

```bash
cd web
npm install
npm install sharp
```

(We use `sharp` to validate PNGs before rendering, which prevents bad files from stalling the queue.)

---

## 4) Run the server

From `web/`:

```bash
node server.js
```

Open in a browser on the same machine:

```text
http://localhost:3000
```

Health check:

```text
http://localhost:3000/api/health
```

---

## 5) Test from another machine (LAN)

1. Find the host machine’s local IP (macOS example):

```bash
ipconfig getifaddr en0
```

2. On the second machine (same Wi‑Fi), open:

```text
http://<HOST_IP>:3000
```

Example:

```text
http://192.168.1.93:3000
```

If it doesn’t load, check macOS Firewall:
- System Settings → Network → Firewall
- allow incoming connections for Node/Terminal (or temporarily disable firewall for testing)

---

## 6) Useful environment variables

You can override key paths/limits (optional):

```bash
# path to processing-java if it’s not on PATH
export PROCESSING_BIN="/Applications/Processing.app/Contents/MacOS/processing-java"

# where job folders are written
export JOBS_ROOT="/srv/embroider/jobs"   # or any writable folder

# queue limits for classroom safety
export MAX_CONCURRENT=1
export MAX_FILES=6
export MAX_FILE_MB=10
export RENDER_TIMEOUT_MS=120000
```

Then run:

```bash
node server.js
```

---

## Notes for classroom use

- If a student uploads a corrupted PNG, the server rejects it immediately with a clear error.
- The render queue prevents the machine from being overwhelmed if many students click Generate.
- Old jobs are cleaned up automatically (see `CLEANUP_HOURS` in `server.js`).

---

## Next upgrades (optional)

- Thumbnails per layer in the UI (helps students choose correct PNGs)
- Presets (dense fill / light fill / cross hatch etc.)
- Save/load settings (export/import JSON presets)
