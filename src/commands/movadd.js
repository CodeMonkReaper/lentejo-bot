import { SlashCommandBuilder } from "discord.js";
import MoviesService from "../services/MoviesService.js";

export default {
    data: new SlashCommandBuilder()
        .setName("movadd")
        .setDescription("Agrega una película con estrellas")
        .addStringOption(option =>
            option
                .setName("nombre")
                .setDescription("Nombre de la película")
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option
                .setName("estrellas")
                .setDescription("Calificación de 1 a 5")
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(5)
        ),

    async execute(interaction) {
        const movieName = interaction.options.getString("nombre");
        const stars = interaction.options.getInteger("estrellas");
        if (stars < 1 || stars > 5) {
            return await interaction.reply("❌ La calificación debe estar entre 1 y 5 estrellas.");
        }
        const starEmoji = "⭐".repeat(stars);
        MoviesService.add(movieName, starEmoji); {
        }
        if (stars === 5) {
            await interaction.reply(`🎬 Película **${movieName}** agregada con calificación: ${starEmoji}\n🔥 Esto… es cine.`);
        } else {
            await interaction.reply(`✅ Película **${movieName}** agregada con calificación: ${starEmoji}`);
        }
    }
};
