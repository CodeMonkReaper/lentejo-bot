import { SlashCommandBuilder } from "discord.js";
import MoviesService from "../services/MoviesService.js";

export default {
    data: new SlashCommandBuilder()
        .setName("movfiltro")
        .setDescription("Filtra películas por nombre o estrellas")
        .addStringOption(option =>
            option
                .setName("nombre")
                .setDescription("Filtrar por nombre de película")
                .setRequired(false)
        )
        .addIntegerOption(option =>
            option
                .setName("estrellas")
                .setDescription("Filtrar por número de estrellas (1 a 5)")
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(5)
        ),

    async execute(interaction) {
        const nombre = interaction.options.getString("nombre");
        const estrellas = interaction.options.getInteger("estrellas");

        const movies = MoviesService.getAll();

        let filtradas = movies;

        // Filtro por nombre
        if (nombre) {
            filtradas = filtradas.filter(m =>
                m.name.toLowerCase().includes(nombre.toLowerCase())
            );
        }

        // Filtro por estrellas
        if (estrellas) {
            const starString = "⭐".repeat(estrellas);
            filtradas = filtradas.filter(m => m.stars === starString);
        }

        if (filtradas.length === 0) {
            return interaction.reply("❌ No se encontraron películas con esos filtros.");
        }

        const list = filtradas
            .map((m, i) => {
                const isCine = m.stars === "⭐⭐⭐⭐⭐" ? " 🎬 Es cine" : "";
                return `${i + 1}. ${m.name} ${m.stars}${isCine}`;
            })
            .join("\n");

        await interaction.reply(`🎬 **Películas filtradas:**\n${list}`);
    }
};
