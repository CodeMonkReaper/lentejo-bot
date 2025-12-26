// src/commands/randomsong.js
import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import fs from "fs";
import path from "path";
import SpotifyService from "../services/SpotifyService.js";

const REQUESTS_PATH = path.resolve("src/data/song_requests.json");
const SAVED_PATH = path.resolve("src/data/saved_songs.json");
const LIMIT_COUNT = 3;
const LIMIT_WINDOW_MIN = 40; // minutos
const COLLECTOR_TIME = 1000 * 60 * 5; // 5 minutos

// --- utilidades de archivo ---
function readJsonSafe(p, fallback) {
  try {
    if (!fs.existsSync(p)) return fallback;
    const raw = fs.readFileSync(p, "utf8");
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error("readJsonSafe error:", e);
    return fallback;
  }
}
function writeJsonSafe(p, obj) {
  try {
    fs.writeFileSync(p, JSON.stringify(obj, null, 2), "utf8");
  } catch (e) {
    console.error("writeJsonSafe error:", e);
  }
}
if (!fs.existsSync(REQUESTS_PATH)) writeJsonSafe(REQUESTS_PATH, {});
if (!fs.existsSync(SAVED_PATH)) writeJsonSafe(SAVED_PATH, []);

function ensureSavedSongFile() {
  if (!fs.existsSync(SAVED_PATH)) writeJsonSafe(SAVED_PATH, []);
}

function saveSongForUser(userId, userTag, song) {
  ensureSavedSongFile();
  try {
    const list = readJsonSafe(SAVED_PATH, []);
    list.push({
      userId,
      userTag,
      song,
      savedAt: new Date().toISOString()
    });
    writeJsonSafe(SAVED_PATH, list);
    return true;
  } catch (e) {
    console.error("saveSongForUser error:", e);
    return false;
  }
}

// --- rate limit ---
function pruneAndCount(userId) {
  const all = readJsonSafe(REQUESTS_PATH, {});
  const now = Date.now();
  const windowMs = LIMIT_WINDOW_MIN * 60 * 1000;
  const arr = (all[userId] || []).filter(ts => now - new Date(ts).getTime() <= windowMs);
  all[userId] = arr;
  writeJsonSafe(REQUESTS_PATH, all);
  return arr.length;
}
function recordRequest(userId) {
  const all = readJsonSafe(REQUESTS_PATH, {});
  all[userId] = all[userId] || [];
  all[userId].push(new Date().toISOString());
  writeJsonSafe(REQUESTS_PATH, all);
}
function timeUntilReset(userId) {
  const all = readJsonSafe(REQUESTS_PATH, {});
  const arr = all[userId] || [];
  if (arr.length < LIMIT_COUNT) return 0;
  const times = arr.map(s => new Date(s).getTime()).sort((a,b)=>a-b);
  const oldest = times[0];
  const resetAt = oldest + LIMIT_WINDOW_MIN * 60 * 1000;
  return Math.max(0, resetAt - Date.now());
}

// --- embed builder ---
function buildSongEmbed(song, userTag) {
  const embed = new EmbedBuilder()
    .setTitle("🎵 Canción aleatoria")
    .setDescription(`**${song.name}** — ${song.artist}`)
    .setURL(song.url || null)
    .setColor("#7C3AED")
    .setFooter({ text: `Pedido por ${userTag}` })
    .setTimestamp();

  if (song.cover) embed.setImage(song.cover);

  embed.addFields(
    { name: "✨ Motivo para escuchar", value: song.shortReason || "Pequeños momentos para escuchar y respirar." },
    { name: "💡 Tip", value: "Si te sobreestimula, baja volumen o prueba solo el preview." }
  );

  return embed;
}

// --- comando ---
export default {
  data: new SlashCommandBuilder()
    .setName("randomsong")
    .setDescription("Devuelve una canción aleatoria de la playlist"),

  async execute(interaction) {
    console.log("RANDOMSONG: invoked by", interaction.user?.tag, interaction.user?.id);

    await interaction.deferReply();

    const userId = interaction.user.id;
    const userTag = `${interaction.user.username}#${interaction.user.discriminator || interaction.user.id}`;

    try {
      // rate limit
      const currentCount = pruneAndCount(userId);
      console.log("RANDOMSONG: currentCount for", userId, "=", currentCount);
      if (currentCount >= LIMIT_COUNT) {
        const ms = timeUntilReset(userId);
        const mins = Math.ceil(ms / 60000);
        await interaction.followUp({ content: `⚠️ Has alcanzado el límite de ${LIMIT_COUNT} canciones cada ${LIMIT_WINDOW_MIN} minutos. Vuelve en ${mins} min.`, ephemeral: true });
        return;
      }

      // get song
      let song;
      try {
        song = await SpotifyService.getRandomSong();
        console.log("RANDOMSONG: SpotifyService.getRandomSong returned:", !!song);
      } catch (err) {
        console.error("randomsong: error obteniendo canción:", err);
        await interaction.followUp({ content: "❌ Error al obtener canción desde Spotify (revisa logs).", ephemeral: true });
        return;
      }

      if (!song) {
        console.warn("randomsong: Spotify devolvió null/empty track.");
        await interaction.followUp({ content: "ℹ️ No hay canciones disponibles en la playlist o hubo un error.", ephemeral: true });
        return;
      }

      // optional quote
      try {
        const { default: QuoteService } = await import("../services/QuoteService.js");
        const q = await QuoteService.getRandomQuote();
        if (q) song.shortReason = q.text;
      } catch (e) { /* ignore */ }

      // register request
      recordRequest(userId);
      console.log("RANDOMSONG: request recorded for", userId);

      // prepare buttons: Otra canción, Guardar canción, Abrir en Spotify
      const saveId = `save_song_${userId}_${Date.now()}`; // unique to this message/user
      const nextId = `random_next_${userId}`;
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(nextId).setLabel("🎶 Otra canción").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(saveId).setLabel("💾 Guardar canción").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setURL(song.url || "https://open.spotify.com").setLabel("Abrir en Spotify").setStyle(ButtonStyle.Link)
      );

      const embed = buildSongEmbed(song, `<@${userId}>`);
      const sent = await interaction.editReply({ embeds: [embed], components: [row] });
      console.log("RANDOMSONG: sent embed, message id:", sent.id);

      // collector
      const collector = sent.createMessageComponentCollector({
        filter: (i) => i.isButton(),
        time: COLLECTOR_TIME
      });

      collector.on("collect", async (i) => {
        console.log("RANDOMSONG: button collect from", i.user.id, "customId:", i.customId);
        try {
          // --- Guardar canción ---
          if (i.customId === saveId) {
            // only the original user can save
            if (i.user.id !== userId) {
              await i.reply({ content: "❌ Solo el usuario que pidió esta canción puede guardarla.", ephemeral: true });
              return;
            }

            // save it
            const ok = saveSongForUser(userId, userTag, {
              name: song.name,
              artist: song.artist,
              url: song.url,
              cover: song.cover,
              preview: song.preview
            });

            if (!ok) {
              await i.reply({ content: "❌ No se pudo guardar la canción. Intenta más tarde.", ephemeral: true });
              return;
            }

            // respond ephemeral and disable the save button in the original message
            await i.reply({ content: "✅ Canción guardada en tus favoritos.", ephemeral: true });

            // build disabled components: replace save button with disabled label
            const disabledRow = new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId(nextId).setLabel("🎶 Otra canción").setStyle(ButtonStyle.Primary),
              new ButtonBuilder().setCustomId(`saved_disabled_${userId}`).setLabel("Guardada ✅").setStyle(ButtonStyle.Secondary).setDisabled(true),
              new ButtonBuilder().setURL(song.url || "https://open.spotify.com").setLabel("Abrir en Spotify").setStyle(ButtonStyle.Link)
            );

            // edit original message to show disabled Save
            try {
              if (sent.editable) await sent.edit({ components: [disabledRow] });
            } catch (e) {
              console.warn("RANDOMSONG: no se pudo editar mensaje para desactivar botón de guardado:", e.message || e);
            }

            return;
          }

          // --- Otra canción ---
          if (i.customId === nextId) {
            // only allow original user
            if (i.user.id !== userId) {
              await i.reply({ content: "❌ Solo el usuario que pidió esta canción puede pedir otra aquí.", ephemeral: true });
              return;
            }

            // rate-limit check
            const nowCount = pruneAndCount(userId);
            console.log("RANDOMSONG: nowCount for", userId, "=", nowCount);
            if (nowCount >= LIMIT_COUNT) {
              const msLeft = timeUntilReset(userId);
              const minsLeft = Math.ceil(msLeft / 60000);
              await i.reply({ content: `⚠️ Límite alcanzado. Intenta en ${minsLeft} min.`, ephemeral: true });
              return;
            }

            await i.deferUpdate();

            // get next song
            const nextSong = await SpotifyService.getRandomSong();
            console.log("RANDOMSONG: nextSong fetched:", !!nextSong);
            if (!nextSong) {
              await i.followUp({ content: "❌ No se pudo obtener otra canción.", ephemeral: true });
              return;
            }

            try {
              const { default: QuoteService } = await import("../services/QuoteService.js");
              const q2 = await QuoteService.getRandomQuote();
              if (q2) nextSong.shortReason = q2.text;
            } catch (_) { }

            // record and build new embed
            recordRequest(userId);
            const newEmbed = buildSongEmbed(nextSong, `<@${userId}>`);

            // keep the Save button disabled state if it was already disabled (check current components)
            // default: recreate a fresh saveId for the new message so user can save new song too
            const newSaveId = `save_song_${userId}_${Date.now()}`;
            const newRow = new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId(`random_next_${userId}`).setLabel("🎶 Otra canción").setStyle(ButtonStyle.Primary),
              new ButtonBuilder().setCustomId(newSaveId).setLabel("💾 Guardar canción").setStyle(ButtonStyle.Success),
              new ButtonBuilder().setURL(nextSong.url || "https://open.spotify.com").setLabel("Abrir en Spotify").setStyle(ButtonStyle.Link)
            );

            // edit message with new embed + new buttons
            await sent.edit({ embeds: [newEmbed], components: [newRow] });
            console.log("RANDOMSONG: message updated with new embed");
            return;
          }

          // unknown customId
          await i.reply({ content: "Acción no reconocida.", ephemeral: true });
        } catch (err) {
          console.error("randomsong collector error:", err);
          try { if (!i.replied) await i.reply({ content: "❌ Ocurrió un error manejando el botón.", ephemeral: true }); } catch(_) {}
        }
      });

      collector.on("end", async () => {
        try {
          if (sent.editable) {
            // disable all interactive buttons when collector ends
            const endRow = new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId(`random_expired_${userId}`).setLabel("Sesión finalizada").setStyle(ButtonStyle.Secondary).setDisabled(true),
              new ButtonBuilder().setCustomId(`saved_expired_${userId}`).setLabel("Guardada/Expirada").setStyle(ButtonStyle.Secondary).setDisabled(true),
              new ButtonBuilder().setURL(song.url || "https://open.spotify.com").setLabel("Abrir en Spotify").setStyle(ButtonStyle.Link)
            );
            await sent.edit({ components: [endRow] }).catch(()=>{});
            console.log("RANDOMSONG: collector ended, buttons disabled");
          }
        } catch (e) {
          console.error("randomsong end error:", e);
        }
      });

    } catch (err) {
      console.error("randomsong: error general:", err);
      try { await interaction.followUp({ content: "❌ Error interno al ejecutar el comando.", ephemeral: true }); } catch (_) {}
    }
  }
};
