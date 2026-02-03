import fs from "fs";
import path from "path";
import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
} from "discord.js";

const CONFIG_PATH = path.resolve("src/data/config.json");
const BUTTON_COLLECTOR_TIME = 1000 * 60 * 15; // 15 minutos

function readConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.error("Error leyendo config.json:", err);
    return {};
  }
}

const DEFAULTS = {
  morning: {
    title: "Buenos días, comunidad",
    description: "Empieza con suavidad — tu ritmo es válido.",
    extra: "Hoy es una nueva oportunidad para cuidarte.",
    color: "#FFD166",
    emoji: "🌅",
  },
  afternoon: {
    title: "Buenas tardes",
    description: "Respira. Estás haciendo lo mejor que puedes.",
    extra: "Vas bien. Sigue a tu propio ritmo.",
    color: "#06D6A0",
    emoji: "🌞",
  },
  night: {
    title: "Buenas noches",
    description: "Cierra el día con ternura hacia ti.",
    extra: "Gracias por llegar hasta aquí hoy.",
    color: "#4D5BCE",
    emoji: "🌙",
  },
  microSteps: [
    {
      title: "Respiración 4-4-4",
      desc: "Inhala 4s — mantén 4s — exhala 4s. Repite 3 veces.",
    },
    {
      title: "Pausa corporal (60s)",
      desc: "Ponte de pie, estira hombros y cuello suavemente.",
    },
    {
      title: "Mini snack consciente",
      desc: "Algo pequeño y nutritivo: fruta, frutos secos o yogurt.",
    },
  ],
  resourcesUrl: "https://discord.com",
};

export default async function bienestarTask(client, moment = "morning") {
  const cfg = readConfig();

  const channelId = (
    cfg.CHANNEL_BIENESTAR || process.env.CHANNEL_BIENESTAR || ""
  ).toString();

  if (!channelId) {
    console.error("❌ CHANNEL_BIENESTAR no definido.");
    return;
  }

  const ctx = {
    ...(DEFAULTS[moment] ?? DEFAULTS.morning),
    ...(cfg.bienestar?.messages?.[moment] || {}),
    microSteps: cfg.bienestar?.microSteps || DEFAULTS.microSteps,
    resourcesUrl: cfg.bienestar?.resourcesUrl || DEFAULTS.resourcesUrl,
  };

  let channel;
  try {
    channel = await client.channels.fetch(channelId);
    if (!channel || typeof channel.send !== "function") return;
  } catch {
    return;
  }

  // =========================
  // Embed principal
  // =========================
  const embed = new EmbedBuilder()
    .setColor(ctx.color)
    .setTitle(`${ctx.emoji} ${ctx.title}`)
    .setDescription(ctx.description)
    .addFields(
      {
        name: "Consejos rápidos",
        value:
          "• 💧 **Hidrátate**\n" +
          "• 🧠 **Respira profundo**\n" +
          "• 🍽️ **Come algo nutritivo**\n" +
          "• 🧍 **Muévete 5 minutos**\n" +
          "• 🛏️ **Descansa si lo necesitas**\n" +
          "• 💬 **Sé amable contigo**",
      },
      { name: "\u200B", value: ctx.extra }
    )
    .setFooter({ text: "Espectrín — Espectro Conce" })
    .setTimestamp();

  // =========================
  // Botones
  // =========================
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("self_regulation")
      .setLabel("Autorregulación")
      .setEmoji("🧘")
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId("need_support")
      .setLabel("Solicitar apoyo")
      .setEmoji("💬")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setLabel("Recursos útiles (próximamente)")
      .setEmoji("📚")
      .setStyle(ButtonStyle.Link)
      .setURL(ctx.resourcesUrl)
      .setDisabled(true)
  );

  const sentMessage = await channel.send({
    embeds: [embed],
    components: [row],
  });

  // =========================
  // Collector
  // =========================
  const collector = sentMessage.createMessageComponentCollector({
    time: BUTTON_COLLECTOR_TIME,
  });

  collector.on("collect", async (interaction) => {
    try {
      // 🧘 Autorregulación
      if (interaction.customId === "self_regulation") {
        const microEmbed = new EmbedBuilder()
          .setColor("#E9ECEF")
          .setTitle("🧘 Autorregulación")
          .setDescription(
            "Elige **uno solo** de estos ejercicios:"
          );

        ctx.microSteps.forEach((s, i) => {
          microEmbed.addFields({
            name: `${i + 1}️⃣ ${s.title}`,
            value: s.desc,
          });
        });

        await interaction.reply({
          ephemeral: true,
          embeds: [microEmbed],
        });
      }

      // 💬 Solicitar apoyo
      else if (interaction.customId === "need_support") {
        await interaction.reply({
          ephemeral: true,
          content:
            "💬 **¿Necesitas apoyo?**\n\n" +
            "👉 Usa el comando **`/apoyo`** y alguien del **staff** te ayudará.\n\n" +
            "No estás solo/a 🤍",
        });
      }
    } catch (err) {
      console.error("Error en collector:", err);
    }
  });
}