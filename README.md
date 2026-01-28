# PEmbroider Web App

A local web app for students to upload PNG layers and generate embroidery files using the PEmbroider Processing (Java) library.

This project is designed to run on a **local school server** (not public cloud). Think of it like a print server for embroidery:

Students upload → server renders → students download `.pes` + preview.

---

## Goal

Students should be able to:

- Upload multiple PNG images (one per embroidery layer)
- Assign a thread colour to each PNG
- Choose an embroidery pattern (hatch mode) per PNG
- Click **Generate**
- Download:
  - `design.pes` (embroidery file)
  - `preview.png` (visual preview)

The system uses PEmbroider on the backend to convert bitmap masks into stitch files.

---

## Architecture

```
Browser (students)
        |
        v
Node / Express API
        |
        v
Processing Renderer (PEmbroider)
```

- Frontend sends:
  - PNG layer files
  - JSON job spec

- Backend:
  - Creates a job folder
  - Runs the Processing renderer
  - Returns preview + embroidery file

---

## MVP Features

- Multiple PNG uploads (one per layer)
- Per-layer:
  - Thread colour picker
  - Pattern dropdown
- Generate button
- Download `.pes`
- Preview image

### MVP Constraints

- Fixed canvas size (800 × 800)
- Automatic thresholding of PNGs to black/white
- Max ~6 layers
- PNG only
- Local network only

---

## Folder Structure

```
/renderer
   renderer.pde

/jobs
   /job-001
      spec.json
      /layers
         red.png
         blue.png
      /out
         design.pes
         preview.png

/web
   server.js
   /public
      index.html
```

- `renderer/` — Processing sketch that reads a job and produces embroidery
- `jobs/` — runtime job folders
- `web/` — Express server + frontend

---

## Job Spec (draft)

Each job is described by a JSON file:

```json
{
  "width": 800,
  "height": 800,
  "layers": [
    {
      "file": "red.png",
      "color": [255, 0, 0],
      "pattern": "CONCENTRIC",
      "spacing": 4,
      "angles": [0, 0],
      "stitch": [10, 20, 0]
    }
  ]
}
```

- `file` — PNG filename inside `layers/`
- `color` — thread RGB
- `pattern` — hatch mode
- `spacing` — hatch spacing
- `angles` — hatch angles (degrees)
- `stitch` — [length, gap, jitter]

---

## Supported Patterns (initial)

- CROSS
- CONCENTRIC
- PARALLEL
- SATIN
- SPIRAL
- PERLIN

These map directly to `PEmbroiderGraphics` constants.

---

## Renderer Responsibilities

The Processing renderer must:

1. Load `spec.json`
2. Load each PNG from `layers/`
3. Convert images to black/white masks (threshold + alpha handling)
4. Apply:
   - Hatch mode
   - Spacing
   - Angles
   - Stitch params
   - Thread colour
5. Draw each layer in order
6. Run `E.optimize()`
7. Export:
   - `out/design.pes`
   - `out/preview.png`

The renderer should be runnable headlessly as a command.

---

## Backend Responsibilities

Express server:

- Accept multipart uploads
- Create job folders
- Write `spec.json`
- Spawn renderer process
- Enforce:
  - File size limits
  - Job timeout
  - Max concurrent jobs
- Serve preview + embroidery files
- Periodically clean old jobs

---

## Frontend Responsibilities

Single-page student UI:

- Upload multiple PNGs
- Show layer list
- Per layer:
  - Colour picker
  - Pattern dropdown
  - Spacing slider
- Generate button
- Preview image
- Download button

Keep UI simple and classroom-proof.

---

## Deployment

Runs on local school server.

Suggested:

- Node.js (LTS)
- Processing renderer (exported app or CLI)
- Jobs stored outside repo
- Run backend via systemd or pm2
- Optional Nginx reverse proxy

Accessible via:

```
http://embroider.school.local
```

LAN only.

---

## Development Stages

1. Build Processing renderer (JSON → PES)
2. Wrap renderer with Express API
3. Build simple frontend
4. Install on school server
5. Add classroom safety + polish

---

## Notes

- This is educational software.
- PEmbroider is GPL + Anti-Capitalist licensed: do not commercialise.
- Prioritise robustness over cleverness.
- Keep everything inspectable for teaching.

---

