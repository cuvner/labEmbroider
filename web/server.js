// web/server.js
// PEmbroider Web App server (queue + cleanup + PNG validation)
//
// Run:
//   cd web
//   npm install
//   npm install sharp
//   node server.js
//
// Env (optional):
//   PORT=3000
//   JOBS_ROOT=/srv/embroider/jobs
//   RENDERER_SKETCH=/srv/embroider/app/renderer
//   PROCESSING_BIN=processing-java   (or full path)
//   MAX_CONCURRENT=1
//   MAX_FILES=6
//   MAX_FILE_MB=10
//   RENDER_TIMEOUT_MS=120000
//   CLEANUP_HOURS=24
//   CLEANUP_INTERVAL_MS=900000

import express from "express";
import multer from "multer";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs/promises";
import { existsSync } from "fs";
import { spawn } from "child_process";

const app = express();
const PORT = process.env.PORT || 3000;

// ---- Paths (repo layout) ----
// repo/
//   renderer/renderer.pde
//   jobs/
//   web/server.js
const REPO_ROOT = path.resolve("..");
const JOBS_ROOT = process.env.JOBS_ROOT || path.join(REPO_ROOT, "jobs");
const RENDERER_SKETCH = process.env.RENDERER_SKETCH || path.join(REPO_ROOT, "renderer");

// Processing binary:
// - if installed via Processing -> Tools -> Install "processing-java", use "processing-java"
// - otherwise set PROCESSING_BIN to full path, e.g.
//   PROCESSING_BIN="/Applications/Processing.app/Contents/MacOS/processing-java"
const PROCESSING_BIN = process.env.PROCESSING_BIN || "processing-java";

// ---- Classroom limits ----
const MAX_FILES = parseInt(process.env.MAX_FILES || "6", 10);
const MAX_FILE_MB = parseInt(process.env.MAX_FILE_MB || "10", 10);
const RENDER_TIMEOUT_MS = parseInt(
  process.env.RENDER_TIMEOUT_MS || String(2 * 60 * 1000),
  10
); // 2 min default
const CLEANUP_HOURS = parseInt(process.env.CLEANUP_HOURS || "24", 10);
const CLEANUP_INTERVAL_MS = parseInt(
  process.env.CLEANUP_INTERVAL_MS || String(15 * 60 * 1000),
  10
); // 15 min default

// Concurrency limit (1–2 recommended)
const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT || "1", 10);

// ---- Upload ----
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_MB * 1024 * 1024,
    files: MAX_FILES,
  },
  fileFilter: (req, file, cb) => {
    const ok =
      file.mimetype === "image/png" ||
      file.originalname.toLowerCase().endsWith(".png");
    cb(ok ? null : new Error("Only PNG files are allowed"), ok);
  },
});

app.use(express.static(path.join(process.cwd(), "public")));

// -----------------------------
// In-memory job registry
// -----------------------------
/**
 * job = {
 *   id,
 *   createdAt,
 *   status: "queued" | "running" | "done" | "error",
 *   message?: string,
 *   previewUrl?: string,
 *   downloadUrl?: string
 * }
 */
const jobs = new Map();

// Simple FIFO queue of job IDs
const queue = [];
let runningCount = 0;

// -----------------------------
// Helpers
// -----------------------------
async function ensureDir(p) {
  await fs.mkdir(p, { recursive: true });
}

function safeBasename(filename) {
  return path.basename(filename).replaceAll("..", "");
}

function nowIso() {
  return new Date().toISOString();
}

function runRenderer(jobDir) {
  return new Promise((resolve, reject) => {
    // IMPORTANT: `--` ensures args are passed to the sketch as args[]
    const args = [`--sketch=${RENDERER_SKETCH}`, "--run", "--", jobDir];

    const child = spawn(PROCESSING_BIN, args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });

    let stdout = "";
    let stderr = "";

    const t = setTimeout(() => {
      child.kill("SIGKILL");
      reject(
        new Error(`Renderer timeout (killed after ${RENDER_TIMEOUT_MS}ms)`)
      );
    }, RENDER_TIMEOUT_MS);

    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));

    child.on("error", (err) => {
      clearTimeout(t);
      reject(err);
    });

    child.on("close", (code) => {
      clearTimeout(t);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`Renderer failed (code ${code})\n${stderr || stdout}`));
    });
  });
}

async function findFirstFile(dir, ext) {
  const items = await fs.readdir(dir);
  const match = items.find((f) => f.toLowerCase().endsWith(ext.toLowerCase()));
  return match ? path.join(dir, match) : null;
}

// -----------------------------
// Queue runner
// -----------------------------
async function processQueue() {
  if (runningCount >= MAX_CONCURRENT) return;
  if (queue.length === 0) return;

  const id = queue.shift();
  const job = jobs.get(id);
  if (!job) return;

  runningCount++;
  job.status = "running";
  job.message = `Running (${nowIso()})`;

  const jobDir = path.join(JOBS_ROOT, id);
  const outDir = path.join(jobDir, "out");

  try {
    await runRenderer(jobDir);

    const previewPath = path.join(outDir, "preview.png");
    const pesPath = await findFirstFile(outDir, ".pes");

    if (!existsSync(previewPath)) throw new Error("Renderer finished but preview.png not found");
    if (!pesPath) throw new Error("Renderer finished but no .pes found");

    job.status = "done";
    job.message = `Done (${nowIso()})`;
    job.previewUrl = `/api/jobs/${id}/preview`;
    job.downloadUrl = `/api/jobs/${id}/download`;
  } catch (err) {
    job.status = "error";
    job.message = err.message || String(err);
  } finally {
    runningCount--;
    setImmediate(processQueue);
  }
}

// -----------------------------
// Cleanup old jobs
// -----------------------------
async function cleanupOldJobs() {
  try {
    await ensureDir(JOBS_ROOT);
    const entries = await fs.readdir(JOBS_ROOT, { withFileTypes: true });

    const cutoff = Date.now() - CLEANUP_HOURS * 60 * 60 * 1000;

    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const id = ent.name;
      const jobPath = path.join(JOBS_ROOT, id);

      try {
        const stat = await fs.stat(jobPath);
        if (stat.mtimeMs < cutoff) {
          await fs.rm(jobPath, { recursive: true, force: true });
          jobs.delete(id);
          const qi = queue.indexOf(id);
          if (qi >= 0) queue.splice(qi, 1);
        }
      } catch {
        // ignore per-folder errors
      }
    }
  } catch (err) {
    console.warn("Cleanup error:", err.message || err);
  }
}
setInterval(cleanupOldJobs, CLEANUP_INTERVAL_MS);

// -----------------------------
// API
// -----------------------------

// Create a job (uploads + spec). Returns job id immediately.
app.post("/api/jobs", upload.array("files"), async (req, res) => {
  try {
    await ensureDir(JOBS_ROOT);

    const id = uuidv4();
    const jobDir = path.join(JOBS_ROOT, id);
    const layersDir = path.join(jobDir, "layers");
    const outDir = path.join(jobDir, "out");

    await ensureDir(layersDir);
    await ensureDir(outDir);

    if (!req.body.spec) {
      return res.status(400).json({ error: "Missing 'spec' field (JSON string)." });
    }

    let spec;
    try {
      spec = JSON.parse(req.body.spec);
    } catch {
      return res.status(400).json({ error: "Invalid JSON in 'spec' field." });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No PNG files uploaded." });
    }

    if (req.files.length > MAX_FILES) {
      return res.status(400).json({ error: `Too many files (max ${MAX_FILES}).` });
    }

    // Validate PNGs (reject corrupted / wrong files early)
    for (const f of req.files) {
      try {
        await sharp(f.buffer).metadata();
      } catch {
        return res.status(400).json({
          error: `Invalid or corrupted PNG: ${f.originalname}`,
        });
      }
    }

    // Save files (after validation)
    for (const f of req.files) {
      const safeName = safeBasename(f.originalname);
      await fs.writeFile(path.join(layersDir, safeName), f.buffer);
    }

    // Save spec.json
    await fs.writeFile(path.join(jobDir, "spec.json"), JSON.stringify(spec, null, 2));

    // Register job + enqueue
    jobs.set(id, {
      id,
      createdAt: Date.now(),
      status: "queued",
      message: `Queued (${nowIso()})`,
    });
    queue.push(id);

    // kick the queue
    setImmediate(processQueue);

    // Return immediately
    res.json({
      id,
      statusUrl: `/api/jobs/${id}`,
      previewUrl: `/api/jobs/${id}/preview`,
      downloadUrl: `/api/jobs/${id}/download`,
      note: "Job queued. Poll statusUrl until status is done.",
    });
  } catch (err) {
    res.status(500).json({ error: err.message || String(err) });
  }
});

// Job status
app.get("/api/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "Job not found (maybe cleaned up)." });

  res.json({
    id: job.id,
    status: job.status,
    message: job.message,
    previewUrl: job.previewUrl || null,
    downloadUrl: job.downloadUrl || null,
    queuePosition: job.status === "queued" ? (queue.indexOf(job.id) + 1) : null,
    running: runningCount,
    maxConcurrent: MAX_CONCURRENT,
  });
});

// Serve preview (only when ready)
app.get("/api/jobs/:id/preview", async (req, res) => {
  const id = req.params.id;
  const job = jobs.get(id);
  if (!job) return res.status(404).send("Job not found.");

  const previewPath = path.join(JOBS_ROOT, id, "out", "preview.png");
  if (!existsSync(previewPath)) return res.status(404).send("Preview not ready.");
  res.sendFile(previewPath);
});

// Download PES (only when ready)
app.get("/api/jobs/:id/download", async (req, res) => {
  try {
    const id = req.params.id;
    const job = jobs.get(id);
    if (!job) return res.status(404).send("Job not found.");

    const outDir = path.join(JOBS_ROOT, id, "out");
    const pesPath = await findFirstFile(outDir, ".pes");
    if (!pesPath) return res.status(404).send("PES not ready.");

    res.download(pesPath, path.basename(pesPath));
  } catch (err) {
    res.status(500).send(err.message || String(err));
  }
});

// Health endpoint
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    running: runningCount,
    queued: queue.length,
    maxConcurrent: MAX_CONCURRENT,
    jobsKnown: jobs.size,
    limits: {
      MAX_FILES,
      MAX_FILE_MB,
      RENDER_TIMEOUT_MS,
      CLEANUP_HOURS,
    },
  });
});

// Start
app.listen(PORT, async () => {
  await ensureDir(JOBS_ROOT);
  console.log(`PEmbroider server running: http://localhost:${PORT}`);
  console.log(`Processing bin: ${PROCESSING_BIN}`);
  console.log(`Renderer sketch: ${RENDERER_SKETCH}`);
  console.log(`Jobs root: ${JOBS_ROOT}`);
  console.log(`Max concurrent renders: ${MAX_CONCURRENT}`);
  console.log(`Cleanup: delete jobs older than ${CLEANUP_HOURS}h (every ${Math.round(CLEANUP_INTERVAL_MS/60000)} min)`);
});

