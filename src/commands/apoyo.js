import {
    SlashCommandBuilder,
    PermissionFlagsBits,
} from "discord.js";
import fs from "fs";
import path from "path";

const CONFIG_PATH = path.resolve("src/data/config.json");
const SUPPORT_ROLE_ID = "1416619969092911114";

function readConfig() {
    try {
        if (!fs.existsSync(CONFIG_PATH)) return {};
        const raw = fs.readFileSync(CONFIG_PATH, "utf8");
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

export default {
    data: new SlashCommandBuilder()
        .setName("apoyo")
        .setDescription("Solicitar apoyo del staff de forma privada"),

    async execute(interaction) {
        const cfg = readConfig();
        const channelId =
            cfg.CHANNEL_BIENESTAR || process.env.CHANNEL_BIENESTAR;

        if (!channelId) {
            return interaction.reply({
                ephemeral: true,
                content: "❌ El canal de bienestar no está configurado.",
            });
        }

        const channel = await interaction.client.channels.fetch(channelId);

        if (!channel || !channel.isTextBased()) {
            return interaction.reply({
                ephemeral: true,
                content: "❌ No se pudo acceder al canal de bienestar.",
            });
        }

        const canCreateThread = channel
            .permissionsFor(interaction.client.user)
            ?.has(PermissionFlagsBits.CreatePublicThreads);

        if (!canCreateThread) {
            return interaction.reply({
                ephemeral: true,
                content:
                    "❌ No tengo permisos para crear hilos en el canal de bienestar.",
            });
        }

        await interaction.reply({
            ephemeral: true,
            content:
                "💬 Tu solicitud fue enviada.\n" +
                "Un miembro del **staff** te ayudará pronto 🤍",
        });

        // 🧵 Crear hilo
        const thread = await channel.threads.create({
            name: `Apoyo • ${interaction.user.username}`,
            autoArchiveDuration: 60,
            reason: `Apoyo solicitado por ${interaction.user.tag}`,
        });

        const guild = interaction.guild;
        if (!guild) return;

        // 🎭 Obtener rol de staff (FORMA CORRECTA)
        const staffRole = guild.roles.cache.get(SUPPORT_ROLE_ID);

        if (staffRole) {
            for (const member of staffRole.members.values()) {
                await thread.members.add(member.id).catch(() => { });
            }
        }

        // 📣 Mensaje inicial en el hilo
        await thread.send({
            content:
                `🆘 **Solicitud de apoyo**\n\n` +
                `👤 Usuario: ${interaction.user}\n` +
                `👥 Staff: <@&${SUPPORT_ROLE_ID}>\n\n` +
                `Gracias por brindar acompañamiento con respeto 🤍`,
        });

        // 📩 DM al usuario
        try {
            await interaction.user.send(
                `💬 Se creó un hilo de apoyo en **${interaction.guild?.name}**:\n${thread.url}`
            );
        } catch {
            // DMs cerrados
        }
    },
};
