import { Client, GatewayIntentBits, Collection } from "discord.js";
import fs from "fs";
import path from "path";

export default class BotClient extends Client {
    constructor() {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages
            ]
        });

        this.commands = new Collection();
        this.loadCommands();
    }

    loadCommands() {
        const commandsPath = path.join(process.cwd(), "src/commands");
        const files = fs.readdirSync(commandsPath);

        for (const file of files) {
            import(`../commands/${file}`).then((cmd) => {
                this.commands.set(cmd.default.data.name, cmd.default);
            });
        }
    }
}
