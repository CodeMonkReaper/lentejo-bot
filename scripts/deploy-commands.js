// scripts/deploy-commands.js
import { REST, Routes } from "discord.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

// Resolver rutas en entorno ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const commands = [];
const commandsPath = path.join(__dirname, "../src/commands");

if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID) {
  console.error("ERROR: falta DISCORD_TOKEN o CLIENT_ID en .env");
  process.exit(1);
}

if (!fs.existsSync(commandsPath)) {
  console.error("ERROR: carpeta de comandos no encontrada:", commandsPath);
  process.exit(1);
}

const files = fs.readdirSync(commandsPath).filter(f => f.endsWith(".js"));
console.log(`Found ${files.length} command files in ${commandsPath}`);

for (const file of files) {
  const fullPath = path.join(commandsPath, file);
  try {
    const cmdModule = await import(`file://${fullPath}`);
    const cmd = cmdModule?.default;
    if (!cmd) {
      console.warn(`⚠️ El archivo ${file} no exporta default — omitiendo.`);
      continue;
    }
    if (!cmd.data || typeof cmd.data.toJSON !== "function") {
      console.warn(`⚠️ El comando ${file} no tiene 'data' válido (SlashCommandBuilder). Omite.`);
      continue;
    }

    commands.push(cmd.data.toJSON());
    console.log(`✅ Preparado para registrar: ${file}`);
  } catch (err) {
    console.error(`❌ Error importando comando ${file}:`, err);
  }
}

if (commands.length === 0) {
  console.warn("⚠️ No se encontraron comandos válidos para registrar. Revisa src/commands.");
}

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

try {
  console.log("Actualizando comandos...");

  if (process.env.GUILD_ID) {
    console.log("Registrando en GUILD:", process.env.GUILD_ID);
    await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), { body: commands });
    console.log("✅ Comandos registrados (guild) correctamente.");
  } else {
    console.log("Registrando globalmente (puede tardar hasta 1 hora en propagarse)...");
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    console.log("✅ Comandos registrados globalmente.");
  }
} catch (e) {
  console.error("❌ ERROR REGISTRANDO COMANDOS:");
  console.error(e);
  process.exit(1);
}
