import { SlashCommandBuilder, PermissionFlagsBits } from "discord.js";
import bienestarTask from "../tasks/bienestarTask.js";
export default {
    data: new SlashCommandBuilder()
        .setName("bienestar-test")
        .setDescription("Test manual del mensaje de bienestar")
        .addStringOption((option) =>
            option
                .setName("momento")
                .setDescription("Momento del día")
                .setRequired(false)
                .addChoices(
                    { name: "Mañana", value: "morning" },
                    { name: "Tarde", value: "afternoon" },
                    { name: "Noche", value: "night" }
                )
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction, client) {
        const moment = interaction.options.getString("momento") || "morning";
        await interaction.reply({
            ephemeral: true,
            content: `🧪 Ejecutando bienestarTask (${moment})...`,
        });
        try {
            await bienestarTask(client, moment);
            console.log(
                `[TEST] bienestarTask ejecutado | moment=${moment} | by=${interaction.user.tag}`
            );

            await interaction.followUp({
                ephemeral: true,
                content: "✅ bienestarTask ejecutado correctamente.",
            });
        } catch (err) {
            console.error("[TEST] Error ejecutando bienestarTask:", err);

            await interaction.followUp({
                ephemeral: true,
                content: "❌ Error ejecutando bienestarTask. Revisa los logs.",
            });
        }
    },
};
