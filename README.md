# PEmbroider Web App

A local-network web application for generating embroidery files using **Processing + PEmbroider**.

Students upload PNG layers, choose stitch patterns and colours in the browser, and receive:

- a preview image
- a `.PES` embroidery file

Designed for **classroom use on a local network** (not public internet), with:

- render queue (prevents overload)
- automatic cleanup
- PNG validation
- simple student UI

This project bridges creative coding, digital fabrication, and computational design.

---

## Features

- Upload multiple PNG layers
- Per-layer colour + stitch pattern
- Global scale control
- Queue-based rendering (safe for classrooms)
- Preview + PES download
- Automatic cleanup of old jobs
- Rejects corrupted PNGs before rendering

Built with:

- Processing + PEmbroider (renderer)
- Node.js + Express (server)
- Vanilla HTML/JS frontend

---

## Folder Structure

```
renderer/        Processing sketch (PEmbroider)
web/             Node server + frontend
jobs/            Generated uploads + outputs (auto-created)
```

---

## Quick Start (Local)

### 1. Install Processing

Download Processing:

https://processing.org/download

After installing, confirm the CLI works:

```bash
processing-java --help
```

On macOS, the binary is usually:

```
/Applications/Processing.app/Contents/MacOS/processing-java
```

---

### 2. Install Node dependencies

From the `web` folder:

```bash
cd web
npm install
npm install sharp
```

---

### 3. Run the server

```bash
node server.js
```

Open in your browser:

```
http://localhost:3000
```

Health check:

```
http://localhost:3000/api/health
```

---

## Using from another machine (same Wi-Fi)

Find the host machine’s IP:

```bash
ipconfig getifaddr en0   # macOS
```

Then on another laptop:

```
http://<HOST_IP>:3000
```

Example:

```
http://192.168.1.93:3000
```

---

## Environment Variables (optional)

```bash
PROCESSING_BIN=/full/path/to/processing-java
JOBS_ROOT=/path/to/jobs

MAX_CONCURRENT=1
MAX_FILES=6
MAX_FILE_MB=10
RENDER_TIMEOUT_MS=120000
```

Defaults are suitable for classroom use.

---

## Classroom Workflow

Typical use:

1. Students design shapes in Illustrator / Krita / Procreate
2. Export transparent PNG layers
3. Upload via browser
4. Choose stitch patterns + colours
5. Generate PES
6. Transfer to embroidery machine

---

## Deployment

See:

- `IT_DEPLOY.md` – server deployment for IT
- `LOCAL_SETUP.md` – local testing guide

Designed for LAN-only environments.

---

## Notes

- This is not intended for public hosting.
- Jobs auto-delete after 24 hours by default.
- Render queue prevents system overload.
- Corrupted PNGs are rejected immediately.

---

## License

Educational / research use.

---

## Author

Built for creative coding + digital fabrication teaching using Processing and PEmbroider.

---
