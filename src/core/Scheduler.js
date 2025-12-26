// src/core/Scheduler.js
import cron from "node-cron";
import fs from "fs";
import path from "path";
import spotifySongTask from "../tasks/spotifySongTask.js";
import bienestarTask from "../tasks/bienestarTask.js";

const CONFIG_PATH = path.resolve("src/data/config.json");

function readConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn("Scheduler: error leyendo config.json:", e);
    return {};
  }
}

function isValidTime(t) {
  // formato HH:MM 00-23:00-59
  return typeof t === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(t.trim());
}

export default class Scheduler {
  // evita iniciar scheduler más de una vez en el mismo proceso
  static started = false;

  static start(client) {
    if (this.started) {
      console.warn("Scheduler: ya iniciado, ignorando nueva llamada.");
      return;
    }

    this.started = true;

    const tz = process.env.TZ || "America/Santiago";
    const cfg = readConfig();

    // --- Canción diaria: lee config.json primero, fallback a .env ---
    // soporta keys: SPOTIFY_HOUR / SPOTIFY_MINUTE en config.json o .env
    const spotifyHour = (cfg.SPOTIFY_HOUR ?? process.env.SPOTIFY_HOUR ?? "").toString();
    const spotifyMinute = (cfg.SPOTIFY_MINUTE ?? process.env.SPOTIFY_MINUTE ?? "").toString();

    if (spotifyHour && spotifyMinute) {
      // si las pusieron como "09:00" en una sola clave, parsearlo
      if (isValidTime(`${spotifyHour}:${spotifyMinute}`) === false && isValidTime(spotifyHour)) {
        const [h, m] = spotifyHour.split(":");
        cron.schedule(`${m} ${h} * * *`, () => spotifySongTask(client), { timezone: tz });
        console.log(`🎵 Canción diaria programada: ${h.padStart(2, "0")}:${m.padStart(2, "0")} (${tz})`);
      } else {
        // caso normal: spotifyHour = "09", spotifyMinute = "00"
        const h = spotifyHour.padStart(2, "0");
        const m = spotifyMinute.padStart(2, "0");
        cron.schedule(`${m} ${h} * * *`, () => spotifySongTask(client), { timezone: tz });
        console.log(`🎵 Canción diaria programada: ${h}:${m} (${tz})`);
      }
    } else if (isValidTime(cfg.SPOTIFY_TIME || "")) {
      // alternativa: una sola clave SPOTIFY_TIME: "09:00"
      const [h, m] = (cfg.SPOTIFY_TIME || "").split(":");
      cron.schedule(`${m} ${h} * * *`, () => spotifySongTask(client), { timezone: tz });
      console.log(`🎵 Canción diaria programada: ${h}:${m} (${tz})`);
    } else {
      console.warn("🎵 Canción diaria: hora no configurada (revisa config.json o .env SPOTIFY_HOUR/SPOTIFY_MINUTE).");
    }

    // --- Bienestar: soporta BIENESTAR_MORNING/AFTERNOON/NIGHT en config.json o .env ---
    const times = {
      morning:
        cfg.BIENESTAR_MORNING ??
        (cfg.bienestarTimes && cfg.bienestarTimes.morning) ??
        process.env.BIENESTAR_MORNING,
      afternoon:
        cfg.BIENESTAR_AFTERNOON ??
        (cfg.bienestarTimes && cfg.bienestarTimes.afternoon) ??
        process.env.BIENESTAR_AFTERNOON,
      night:
        cfg.BIENESTAR_NIGHT ??
        (cfg.bienestarTimes && cfg.bienestarTimes.night) ??
        process.env.BIENESTAR_NIGHT,
    };

    for (const [key, time] of Object.entries(times)) {
      if (!time) {
        console.warn(`🌱 Bienestar (${key}) no programado: falta configuración de hora.`);
        continue;
      }

      // Si la hora está en formato "HH:MM" ya está lista, si vino como "HH" o "MM" no es válido
      if (!isValidTime(time)) {
        console.warn(`🌱 Bienestar (${key}) ignorado: formato de hora inválido -> "${time}" (esperado HH:MM).`);
        continue;
      }

      const [hour, minute] = time.split(":");
      const cronTime = `${minute} ${hour} * * *`;

      cron.schedule(
        cronTime,
        () => {
          try {
            bienestarTask(client, key);
          } catch (err) {
            console.error(`Error ejecutando bienestarTask (${key}):`, err);
          }
        },
        { timezone: tz }
      );

      console.log(`🌱 Bienestar (${key}) programado: ${time} (${tz})`);
    }

    console.log("✅ Scheduler cargado correctamente.");
  }
}
