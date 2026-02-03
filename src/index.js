import dotenv from "dotenv";
dotenv.config();

import BotClient from "./core/botClient.js";
import Scheduler from "./core/Scheduler.js";
import BotRunner from "./botRunner.js";

async function startBot() {
  try {
    const client = new BotClient();

    // ✅ Log cuando el bot esté listo
    client.once("ready", () => {
      console.log(`✅ Bot listo: ${client.user?.tag || "unknown"}`);
    });

    // 🎯 Listener de comandos slash
    client.on("interactionCreate", async (interaction) => {
      if (!interaction.isChatInputCommand()) return;

      const command = client.commands.get(interaction.commandName);

      if (!command) {
        console.log(`⚠️ Comando no encontrado: ${interaction.commandName}`);
        return;
      }

      try {
        await command.execute(interaction, client);
      } catch (error) {
        console.error("❌ Error ejecutando comando:", error);

        try {
          if (interaction.replied || interaction.deferred) {
            await interaction.followUp({
              content: "❌ Error ejecutando el comando",
              ephemeral: true,
            });
          } else {
            await interaction.reply({
              content: "❌ Error ejecutando el comando",
              ephemeral: true,
            });
          }
        } catch (_) {}
      }
    });

    // 🔐 Login
    await client.login(process.env.DISCORD_TOKEN);
    console.log("🔐 Login realizado, token aceptado.");

    // 📌 Log de guilds conectados (útil para debug)
    console.log(
      "🏠 Guilds del bot:\n" +
        client.guilds.cache.map((g) => `${g.id} - ${g.name}`).join("\n")
    );

    // 🔗 Conectar BotRunner
    BotRunner.setClient(client);
    console.log("🔗 BotRunner inicializado con client");

    // 🌐 Importar server (Express) en el mismo proceso
    try {
      await import("../server.js"); // ajusta path si es necesario
      console.log("🔁 Server importado desde index.js — corriendo en mismo proceso.");
    } catch (err) {
      console.warn(
        "⚠️ No se pudo importar server.js desde index.js:",
        err.message || err
      );
    }

    // ⏰ Iniciar scheduler (una sola vez)
    Scheduler.start(client);
    console.log("⏰ Scheduler iniciado");

    // 🧯 Manejo básico de errores globales
    process.on("unhandledRejection", (reason, p) => {
      console.error("🚨 Unhandled Rejection at:", p, "reason:", reason);
    });

    process.on("uncaughtException", (err) => {
      console.error("🚨 Uncaught Exception:", err);
    });

  } catch (err) {
    console.error("❌ Error arrancando bot:", err);
    process.exit(1);
  }
}

startBot();
