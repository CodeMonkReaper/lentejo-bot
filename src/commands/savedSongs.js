// src/commands/savedsongs.js
import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import fs from "fs";
import path from "path";

const SAVED_SONGS_PATH = path.resolve("src/data/saved_songs.json");

function readSavedSongs() {
    try {
        if (!fs.existsSync(SAVED_SONGS_PATH)) return [];
        const raw = fs.readFileSync(SAVED_SONGS_PATH, "utf8");
        return raw ? JSON.parse(raw) : [];
    } catch (err) {
        console.error("Error leyendo saved_songs.json:", err);
        return [];
    }
}

export default {
    data: new SlashCommandBuilder()
        .setName("savedsongs")
        .setDescription("Muestra las canciones que se han guardado")
        .addUserOption((opt) =>
            opt.setName("user").setDescription("Filtrar por usuario (opcional)").setRequired(false)
        ),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: false });

        try {
            const filterUser = interaction.options.getUser("user");
            const all = readSavedSongs();

            // si piden filtrar por usuario
            let list = all;
            if (filterUser) {
                list = all.filter((s) => s.userId === filterUser.id);
            }

            if (!list || list.length === 0) {
                return interaction.editReply(
                    filterUser
                        ? `ℹ️ ${filterUser.username} no tiene canciones guardadas.`
                        : "ℹ️ No hay canciones guardadas aún."
                );
            }

            // ordenar por fecha descendente
            list.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));

            // limitar para evitar spam (configurable)
            const LIMIT = 50;
            const truncated = list.length > LIMIT;
            const toShow = list.slice(0, LIMIT);

            // Agrupar en embeds de 6 items cada uno (Discord embed tamaño razonable)
            const CHUNK = 6;
            const embeds = [];
            for (let i = 0; i < toShow.length; i += CHUNK) {
                const chunk = toShow.slice(i, i + CHUNK);
                const e = new EmbedBuilder()
                    .setTitle(filterUser ? `Canciones guardadas — ${filterUser.username}` : "Canciones guardadas")
                    .setColor("#8B5CF6")
                    .setFooter({ text: `Mostrando ${i + 1}-${i + chunk.length} de ${list.length}${truncated ? " (truncado)" : ""}` });

                // añadir campos: "Nombre — Artista" con link y quien lo guardó y fecha
                chunk.forEach((entry, idx) => {
                    const song = entry.song || {};
                    const name = song.name || "—";
                    const artist = song.artist || "—";
                    const url = song.url || "";
                    const userTag = entry.userTag || `<@${entry.userId}>`;
                    const savedAt = entry.savedAt ? new Date(entry.savedAt).toLocaleString("es-CL") : "—";

                    // value breve y legible
                    const value =
                        `${artist}${url ? ` • [Abrir](${url})` : ""}\n` +
                        `Guardado por: ${userTag} • ${savedAt}`;

                    e.addFields({ name: `${i + idx + 1}. ${name}`, value });
                });

                embeds.push(e);
            }

            // Si hay muchos embeds, enviar el primero y luego los siguientes con followUp
            await interaction.editReply({ embeds: [embeds[0]] });

            for (let j = 1; j < embeds.length; j++) {
                // espera un poco entre followUps para evitar ratelimit (opcional)
                await interaction.followUp({ embeds: [embeds[j]] });
            }

            if (truncated) {
                await interaction.followUp({ content: `⚠️ Se muestran las últimas ${LIMIT} canciones. Para ver todo, descarga el archivo saved_songs.json desde el servidor.` });
            }
        } catch (err) {
            console.error("Error ejecutando /savedsongs:", err);
            try {
                await interaction.editReply("❌ Ocurrió un error leyendo las canciones guardadas.");
            } catch (_) { }
        }
    }
};
