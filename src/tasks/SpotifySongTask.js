// src/tasks/spotifySongTask.js
import fs from "fs";
import path from "path";
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } from "discord.js";
import SpotifyService from "../services/SpotifyService.js";
import QuoteService from "../services/QuoteService.js";

const CONFIG_PATH = path.resolve("src/data/config.json");
const SAVED_SONGS_PATH = path.resolve("src/data/saved_songs.json");
const COLLECTOR_TIME = 1000 * 60 * 10; // 10 minutos para los botones

function readConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error("Error leyendo config.json:", e);
    return {};
  }
}

function ensureSavedSongsFile() {
  try {
    if (!fs.existsSync(SAVED_SONGS_PATH)) {
      fs.writeFileSync(SAVED_SONGS_PATH, JSON.stringify([], null, 2), "utf8");
    }
  } catch (e) {
    console.error("Error creando saved_songs.json:", e);
  }
}

function saveSongForUser(userId, song) {
  ensureSavedSongsFile();
  try {
    const raw = fs.readFileSync(SAVED_SONGS_PATH, "utf8");
    const list = raw ? JSON.parse(raw) : [];
    list.push({
      userId,
      song,
      savedAt: new Date().toISOString()
    });
    fs.writeFileSync(SAVED_SONGS_PATH, JSON.stringify(list, null, 2), "utf8");
    return true;
  } catch (e) {
    console.error("Error guardando canción:", e);
    return false;
  }
}

export default async function spotifySongTask(client) {
  const cfg = readConfig();

  // Soportar tanto CHANNEL_SPOTIFY como CHANNEL_DIARIO para compatibilidad
  const channelId = (cfg.CHANNEL_SPOTIFY || cfg.CHANNEL_DIARIO || process.env.CHANNEL_SPOTIFY || process.env.CHANNEL_DIARIO || "").toString();
  console.log("DEBUG spotifySongTask - channelId usado:", channelId);

  if (!channelId) {
    console.error("❌ CHANNEL_SPOTIFY / CHANNEL_DIARIO no definido (config.json o .env)");
    return;
  }

  // Obtener canal
  let channel;
  try {
    channel = await client.channels.fetch(channelId);
    if (!channel) {
      console.error("❌ client.channels.fetch devolvió null para el canal:", channelId);
      return;
    }
  } catch (err) {
    console.error("❌ Error fetch channel (spotifySongTask):", err?.code || err?.message || err);
    return;
  }

  // Obtener canción y frase
  let song;
  let quote;
  try {
    song = await SpotifyService.getRandomSong();
    quote = await QuoteService.getRandomQuote();
  } catch (err) {
    console.error("❌ Error obteniendo song/quote:", err?.message || err);
    return;
  }

  if (!song) {
    try {
      await channel.send({ content: "❌ No se pudo obtener la canción." });
    } catch (_) {}
    return;
  }

  // Construir embed principal (neurodivergent-friendly: estructura clara, buen contraste)
  const mainEmbed = new EmbedBuilder()
    .setTitle(`🎵 Canción del día`)
    .setDescription(`**${song.name}** — ${song.artist}`)
    .setURL(song.url || null)
    .setColor("#8B5CF6") // morado suave
    .setThumbnail(song.cover || null)
    .addFields(
      { name: "¿Por qué escucharla?", value: "Pequeños momentos para sentir, escuchar y respirar. Si te abruma el sonido, baja el volumen y prueba solo el preview." }
    )
    .setFooter({ text: "Te lo dice Espectrín — Comunidad Espectro Conce" });

  // Embed con frase motivadora (en español)
  const quoteText = quote?.text || "Cada día es una oportunidad.";
  const quoteAuthor = quote?.author || "Anónimo";
  const quoteEmbed = new EmbedBuilder()
    .setColor("#06B6D4")
    .setDescription(`💬 *"${quoteText}"*\n— ${quoteAuthor}`)
    .setFooter({ text: "Frase motivadora del día" });

  // Embed con tips sensoriales y cómo disfrutar la música (neurodivergent-friendly)
  const tipsEmbed = new EmbedBuilder()
    .setColor("#F59E0B")
    .setTitle("Consejos para disfrutar")
    .addFields(
      { name: "🔉 Si te sientes sobreestimulado", value: "Baja el volumen — intenta escuchar 30s y respira." },
      { name: "🧠 Si te sientes desconectado", value: "Cierra los ojos, sigue el ritmo con un gesto pequeño (mover la cabeza o el pie)." },
      { name: "✨ Mini-actividad", value: "Escucha el primer estribillo y elige una palabra que te guste — anótala." }
    )
    .setFooter({ text: "Pequeños pasos, gran impacto" });

  // Botones: Link (Spotify), Enviar foto (custom), Guardar canción (custom)
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setURL(song.url || "https://open.spotify.com")
      .setLabel("Abrir en Spotify")
      .setEmoji("🔗")
      .setStyle(ButtonStyle.Link),

    new ButtonBuilder()
      .setCustomId("send_daily_photo")
      .setLabel("Enviar tu foto diaria")
      .setEmoji("📸")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("save_song")
      .setLabel("Guardar canción")
      .setEmoji("💾")
      .setStyle(ButtonStyle.Primary)
  );

  // Enviar embeds (solo embeds) con botones
  let sentMessage;
  try {
    sentMessage = await channel.send({
      embeds: [mainEmbed, quoteEmbed, tipsEmbed],
      components: [row]
    });
    console.log("✅ spotifySongTask embeds enviados al canal:", channelId);
  } catch (err) {
    console.error("❌ Error enviando embeds:", err?.code || err?.message || err);
    return;
  }

  // Enviar preview si existe (archivo o URL)
  if (song.preview) {
    try {
      // Discord acepta archivos vía URL en `files`
      await channel.send({ content: "🎧 Preview (30s):", files: [song.preview] });
    } catch (err) {
      console.warn("⚠️ No se pudo enviar preview:", err?.message || err);
    }
  }

  // Crear collector para botones (funcionalidad)
  try {
    const collector = sentMessage.createMessageComponentCollector({
      filter: (i) => i.isButton(),
      time: COLLECTOR_TIME
    });

    collector.on("collect", async (interaction) => {
      try {
        if (interaction.customId === "send_daily_photo") {
          // Respuesta efímera guiando cómo enviar la foto
          await interaction.reply({
            ephemeral: true,
            content:
              "📸 ¡Genial! Para enviar tu foto diaria, súbela directamente en este canal con el botón + o arrastrando la imagen. También puedes usar /uploadphoto si existe en el servidor."
          });
        } else if (interaction.customId === "save_song") {
          // Guardar la canción para el usuario
          const ok = saveSongForUser(interaction.user.id, {
            name: song.name,
            artist: song.artist,
            url: song.url,
            savedFromChannel: channelId
          });

          if (ok) {
            await interaction.reply({ ephemeral: true, content: "✅ Canción guardada en tus favoritos." });
          } else {
            await interaction.reply({ ephemeral: true, content: "❌ No se pudo guardar la canción." });
          }
        } else {
          await interaction.reply({ ephemeral: true, content: "Acción no reconocida." });
        }
      } catch (err) {
        console.error("Error manejando interacción de botón (spotifySongTask):", err?.message || err);
        try {
          if (!interaction.replied) await interaction.reply({ ephemeral: true, content: "❌ Ocurrió un error." });
        } catch (_) {}
      }
    });

    collector.on("end", async (collected) => {
      try {
        // Quitar botones para evitar acciones inválidas luego
        if (sentMessage.editable) {
          await sentMessage.edit({ components: [] }).catch(() => {});
        }
      } catch (e) {}
      console.log("Collector spotifySongTask terminado. Recolectadas:", collected.size);
    });
  } catch (err) {
    console.error("❌ Error creando collector (spotifySongTask):", err?.message || err);
  }
}
