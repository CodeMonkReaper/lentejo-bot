import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder
} from "discord.js";

import { readConfig, writeConfig } from "../utils/configStore.js";
import Scheduler from "../scheduler/scheduler.js";

const OPTIONS = [
    { label: "🎵 Spotify Playlist ID", value: "SPOTIFY_PLAYLIST_ID" },
    { label: "📢 Canal Diario", value: "CHANNEL_DIARIO" },
    { label: "🌱 Bienestar Mañana", value: "BIENESTAR_MORNING" },
    { label: "🌱 Bienestar Tarde", value: "BIENESTAR_AFTERNOON" },
    { label: "🌱 Bienestar Noche", value: "BIENESTAR_NIGHT" },
    { label: "⏰ Hora Spotify", value: "SPOTIFY_TIME" }
];

export default {
    data: new SlashCommandBuilder()
        .setName("settings")
        .setDescription("Panel de configuración del bot")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const cfg = readConfig();

        const embed = new EmbedBuilder()
            .setTitle("⚙️ Panel de Configuración")
            .setDescription("Selecciona qué deseas modificar")
            .setColor("#7C3AED")
            .addFields(
                { name: "Playlist", value: cfg.SPOTIFY_PLAYLIST_ID || "No definida" },
                { name: "Canal Diario", value: `<#${cfg.CHANNEL_DIARIO}>` || "No definido" },
                { name: "Bienestar Mañana", value: cfg.BIENESTAR_MORNING || "—" },
                { name: "Bienestar Tarde", value: cfg.BIENESTAR_AFTERNOON || "—" },
                { name: "Bienestar Noche", value: cfg.BIENESTAR_NIGHT || "—" },
                {
                    name: "Spotify Hora",
                    value: `${cfg.SPOTIFY_HOUR ?? "?"}:${cfg.SPOTIFY_MINUTE ?? "?"}`
                }
            );

        const row = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("settings_select")
                .setPlaceholder("Elige una opción")
                .addOptions(OPTIONS)
        );

        await interaction.reply({
            embeds: [embed],
            components: [row],
            ephemeral: true
        });
    }
};
