# PEmbroider Web App — IT Deployment Guide

This document is for IT staff deploying the PEmbroider Web App on an internal (LAN-only) server.

The system allows students to upload PNG files via a browser. The server runs Processing (PEmbroider) headlessly to generate embroidery files (.PES) plus a preview image, which students then download.

This service is intended for **local network use only** (not public internet).

---

## System Overview

Components:

- Node.js (Express web server)
- Processing + PEmbroider (renderer)
- Local job folders (uploads + outputs)
- Render queue (limits concurrent jobs)
- Automatic cleanup of old jobs

High-level flow:

1. Student uploads PNG layers + settings
2. Server creates a job folder
3. Job enters queue
4. Processing generates preview + PES
5. Student downloads results

---

## Recommended Platform

Preferred:

- Linux (Ubuntu/Debian)
- Node.js LTS (18+)
- OpenJDK 11+
- Xvfb (for headless Processing)

Also supported:

- macOS
- Windows

Linux is recommended for reliability in shared environments.

---

## Processing Installation

Processing is required for rendering.

Download Processing:

https://processing.org/download

After installation, ensure the command-line tool works:

```bash
processing-java --help
```

On macOS the binary is typically:

```
/Applications/Processing.app/Contents/MacOS/processing-java
```

If `processing-java` is not on PATH, provide the full path via:

```bash
export PROCESSING_BIN=/full/path/to/processing-java
```

---

## Suggested Folder Layout

Example:

```
/srv/embroider/
  app/        (project repository)
  jobs/       (temporary uploads + outputs)
```

Inside the repo:

```
app/
  renderer/
  web/
```

The `jobs` folder must be writable by the service account.

---

## Node Setup

From `app/web`:

```bash
npm install
npm install sharp
```

(Sharp is used to validate PNGs before rendering.)

---

## Environment Variables (optional)

```bash
PORT=3000
PROCESSING_BIN=processing-java
JOBS_ROOT=/srv/embroider/jobs

# classroom limits
MAX_CONCURRENT=1
MAX_FILES=6
MAX_FILE_MB=10
RENDER_TIMEOUT_MS=120000
```

Defaults are safe if not provided.

---

## Starting the Server (manual test)

From:

```
/srv/embroider/app/web
```

Run:

```bash
node server.js
```

Service will be available on:

```
http://<server-ip>:3000
```

Health endpoint:

```
/api/health
```

---

## Running as a Linux Service (systemd)

Create:

```
/etc/systemd/system/pembroider.service
```

Contents:

```ini
[Unit]
Description=PEmbroider Web App
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/srv/embroider/app/web
ExecStart=/usr/bin/node server.js
Restart=always
Environment=JOBS_ROOT=/srv/embroider/jobs
Environment=PROCESSING_BIN=processing-java
Environment=MAX_CONCURRENT=1

[Install]
WantedBy=multi-user.target
```

Enable:

```bash
sudo systemctl daemon-reload
sudo systemctl enable pembroider
sudo systemctl start pembroider
```

Logs:

```bash
journalctl -u pembroider -f
```

---

## Networking

Default port: 3000

Options:

- expose port 3000 internally
- or reverse proxy to 80/443 via nginx/apache

Service should remain LAN-only.

---

## Automatic Cleanup

Job folders older than 24 hours are deleted automatically.

Adjust via:

```bash
CLEANUP_HOURS
```

---

## Security Notes

- PNG uploads only
- File size + count limits enforced
- Render queue prevents overload
- Jobs auto-expire
- No authentication (designed for trusted LAN)

Do not expose publicly.

---

## Typical Classroom Workflow

1. Students prepare PNG layers (Illustrator / Krita / Procreate)
2. Upload via browser
3. Adjust stitch parameters
4. Generate PES
5. Transfer to embroidery machine

---

## Support

This is a local teaching tool.

Stack:
- Processing + PEmbroider
- Node.js + Express

End of document.
