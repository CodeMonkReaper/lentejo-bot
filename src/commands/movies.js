import { SlashCommandBuilder } from "discord.js";
import MoviesService from "../services/MoviesService.js";

export default {
  data: new SlashCommandBuilder()
    .setName("movies")
    .setDescription("Muestra todas las películas vistas"),

  async execute(interaction) {
    const movies = MoviesService.getAll();

    if (movies.length === 0) {
      return interaction.reply("🎬 Aún no hay películas registradas.");
    }

    const list = movies
      .map((m, i) => {
        const isCine = m.stars === "⭐⭐⭐⭐⭐" ? " 🎬 Es cine" : "";
        return `${i + 1}. ${m.name} ${m.stars}${isCine}`;
      })
      .join("\n");

    await interaction.reply(`🎬 **Películas vistas:**\n${list}`);
  }
};
