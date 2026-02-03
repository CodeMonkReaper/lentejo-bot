import fs from "fs";
import path from "path";

const CONFIG_PATH = path.resolve("src/data/config.json");

export function readConfig() {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
}

export function writeConfig(patch) {
    const current = readConfig();
    const updated = { ...current, ...patch };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(updated, null, 2));
    return updated;
}
