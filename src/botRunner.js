// src/botRunner.js
import spotifySongTask from "./tasks/spotifySongTask.js";
import bienestarTask from "./tasks/bienestarTask.js";

let _client = null;

export default {
  // Llamar desde src/index.js: BotRunner.setClient(client);
  setClient(client) {
    _client = client;
  },

  // Métodos que el server podrá invocar
  async runSpotifyTask() {
    if (!_client) throw new Error("Client no inicializado en BotRunner");
    return spotifySongTask(_client);
  },

  async runBienestarTask(moment = "morning") {
    if (!_client) throw new Error("Client no inicializado en BotRunner");
    return bienestarTask(_client, moment);
  }
};
