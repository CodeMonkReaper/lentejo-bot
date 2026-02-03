// server.js
import express from "express";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(bodyParser.json());

// Rutas a archivos de datos
const dataDir = path.join(__dirname, "src", "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const configPath = path.join(dataDir, "config.json");
const moviesPath = path.join(dataDir, "movies.json");
const quotesPath = path.join(dataDir, "quotes.json");
const logsPath = path.join(dataDir, "panel.logs.txt");

// Helpers
const readJson = (p, fallback = null) => {
  try {
    if (!fs.existsSync(p)) return fallback;
    const raw = fs.readFileSync(p, "utf8");
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error("readJson error", p, err);
    return fallback;
  }
};
const writeJson = (p, obj) => {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), "utf8");
};
const appendLog = (line) => {
  const ts = new Date().toISOString();
  fs.appendFileSync(logsPath, `[${ts}] ${line}\n`);
};

// Autenticación mínima con token
const API_TOKEN = process.env.CONTROL_PANEL_TOKEN || null;
const requireAuth = (req, res, next) => {
  if (!API_TOKEN) return next(); // si no está configurado, dejamos abierto (en dev)
  const header = req.headers["x-api-token"] || "";
  if (header !== API_TOKEN) return res.status(401).json({ error: "Unauthorized" });
  next();
};

// --- ENDPOINTS ---

// Health
app.get("/api/health", (req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

// CONFIG
app.get("/api/config", requireAuth, (req, res) => {
  const cfg = readJson(configPath, {});
  res.json(cfg);
});

app.post("/api/config", requireAuth, (req, res) => {
  const incoming = req.body || {};
  const current = readJson(configPath, {});
  const merged = { ...current, ...incoming };
  writeJson(configPath, merged);
  appendLog("CONFIG_UPDATED");
  res.json(merged);
});

// MOVIES
app.get("/api/movies", requireAuth, (req, res) => {
  const list = readJson(moviesPath, []);
  res.json(list);
});

app.put("/api/movies", requireAuth, (req, res) => {
  const { name, stars } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });
  const list = readJson(moviesPath, []);
  const safeStars = Math.max(1, Math.min(5, Number(stars) || 5));
  const starEmoji = "⭐".repeat(safeStars);
  list.push({ name, stars: starEmoji, addedAt: new Date().toISOString() });
  writeJson(moviesPath, list);
  appendLog(`MOVIE_ADD: ${name}`);
  res.json(list);
});

app.delete("/api/movies", requireAuth, (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });
  const list = readJson(moviesPath, []);
  const filtered = list.filter(m => m.name.toLowerCase() !== name.toLowerCase());
  writeJson(moviesPath, filtered);
  appendLog(`MOVIE_DEL: ${name}`);
  res.json(filtered);
});

// QUOTES
app.get("/api/quotes", requireAuth, (req, res) => {
  const list = readJson(quotesPath, []);
  res.json(list);
});

app.put("/api/quotes", requireAuth, (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: "text required" });
  const list = readJson(quotesPath, []);
  list.push(text);
  writeJson(quotesPath, list);
  appendLog("QUOTE_ADD");
  res.json(list);
});

// LOGS (últimas líneas)
app.get("/api/logs", requireAuth, (req, res) => {
  if (!fs.existsSync(logsPath)) return res.json([]);
  const raw = fs.readFileSync(logsPath, "utf8").trim().split("\n").slice(-200).reverse();
  res.json(raw);
});

// RUN TASKS
// Esto intenta cargar src/botRunner.js (si existe) y llamar a sus funciones.
let BotRunner = null;
try {
  const botRunnerPath = path.join(__dirname, "src", "botRunner.js");
  if (fs.existsSync(botRunnerPath)) {
    // import dinámico
    const mod = await import(`file://${botRunnerPath}`);
    BotRunner = mod.default;
    console.log("BotRunner cargado en server.");
  } else {
    console.log("BotRunner no existe (crear src/botRunner.js para habilitar run tasks).");
  }
} catch (e) {
  console.warn("No se pudo importar BotRunner:", e.message || e);
}

app.post("/api/run/:task", requireAuth, async (req, res) => {
  const task = req.params.task;
  if (!BotRunner) return res.status(500).json({ error: "BotRunner no disponible" });

  try {
    appendLog(`RUN_TASK_REQUEST: ${task}`);
    if (task === "spotify") {
      await BotRunner.runSpotifyTask();
    } else if (task === "bienestar") {
      const moment = req.body.moment || "morning";
      await BotRunner.runBienestarTask(moment);
    } else {
      return res.status(400).json({ error: "Unknown task" });
    }
    appendLog(`RUN_TASK_DONE: ${task}`);
    res.json({ ok: true });
  } catch (err) {
    console.error("Error running task:", err);
    appendLog(`RUN_TASK_ERROR: ${task} -> ${err.message || String(err)}`);
    res.status(500).json({ error: err.message || String(err) });
  }
});

// Static serving (opcional) — client_build carpeta
const clientBuild = path.join(__dirname, "client_build");
if (fs.existsSync(clientBuild)) {
  app.use(express.static(clientBuild));
  app.get("*", (req, res) => res.sendFile(path.join(clientBuild, "index.html")));
}

// START
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Control API escuchando en http://localhost:${port}`);
});
