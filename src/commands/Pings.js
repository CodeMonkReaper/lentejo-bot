import { SlashCommandBuilder } from "discord.js";

export default {
    data: new SlashCommandBuilder()
        .setName("ping")
        .setDescription("Prueba si LentejoBot está funcionando"),

    async execute(interaction) {
        await interaction.reply("Pong 🐢");
    }
};
