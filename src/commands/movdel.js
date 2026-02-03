import { SlashCommandBuilder } from "discord.js";
import MoviesService from "../services/MoviesService.js";

export default {
  data: new SlashCommandBuilder()
    .setName("movdel")
    .setDescription("Elimina una película de la lista")
    .addStringOption(option =>
      option
        .setName("nombre")
        .setDescription("Nombre de la película a eliminar")
        .setRequired(true)
    ),

  async execute(interaction) {
    const movieName = interaction.options.getString("nombre");

    const deleted = MoviesService.deleteByName(movieName);

    if (!deleted) {
      return interaction.reply(
        `❌ No se encontró la película **${movieName}**.`
      );
    }

    await interaction.reply(
      `🗑️ Película **${movieName}** eliminada correctamente.`
    );
  }
};
