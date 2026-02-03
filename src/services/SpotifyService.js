// src/services/SpotifyService.js
import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import fetch from "node-fetch";

const CONFIG_PATH = path.resolve("src/data/config.json");

function readConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn("SpotifyService: error leyendo config.json:", e);
    return {};
  }
}

class SpotifyService {
  constructor() {
    // Credenciales sensibles siguen viniendo de .env
    this.clientId = process.env.SPOTIFY_CLIENT_ID;
    this.clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
    this.refreshToken = process.env.SPOTIFY_REFRESH_TOKEN;

    // playlistId lo tomamos de config.json primero, si no existe usamos .env
    const cfg = readConfig();
    this.playlistId = (cfg.SPOTIFY_PLAYLIST_ID || cfg.SPOTIFY_PLAYLIST || process.env.SPOTIFY_PLAYLIST_ID || process.env.SPOTIFY_PLAYLIST || "").toString();

    if (cfg.SPOTIFY_PLAYLIST_ID || cfg.SPOTIFY_PLAYLIST) {
      console.log("SpotifyService: playlistId cargado desde config.json ->", this.playlistId);
    } else if (process.env.SPOTIFY_PLAYLIST_ID || process.env.SPOTIFY_PLAYLIST) {
      console.log("SpotifyService: playlistId cargado desde .env ->", this.playlistId);
    } else {
      console.warn("SpotifyService: No se encontró SPOTIFY_PLAYLIST_ID en config.json ni en .env");
    }

    this.accessToken = null;
    this.expiresAt = null;
  }

  // 🔁 Renovar access token usando refresh token
  async refreshAccessToken() {
    if (!this.clientId || !this.clientSecret || !this.refreshToken) {
      console.error("SpotifyService: faltan credenciales (clientId/clientSecret/refreshToken).");
      return false;
    }

    try {
      const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(`${this.clientId}:${this.clientSecret}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: this.refreshToken
        })
      });

      const data = await res.json();

      if (!data || !data.access_token) {
        console.error("❌ Error refrescando token de Spotify:", data);
        return false;
      }

      this.accessToken = data.access_token;
      this.expiresAt = Date.now() + (data.expires_in || 3600) * 1000;
      console.log("✅ Spotify OAuth token renovado correctamente");
      return true;
    } catch (err) {
      console.error("SpotifyService.refreshAccessToken error:", err);
      return false;
    }
  }

  // ✅ Verifica que haya token válido
  async ensureToken() {
    if (!this.accessToken || Date.now() >= (this.expiresAt || 0)) {
      return await this.refreshAccessToken();
    }
    return true;
  }

  // 🎵 Obtener canciones de la playlist
  async getPlaylistTracks() {
    if (!this.playlistId) {
      console.error("SpotifyService.getPlaylistTracks: playlistId no definido.");
      return null;
    }

    const ok = await this.ensureToken();
    if (!ok) return null;

    try {
      const res = await fetch(`https://api.spotify.com/v1/playlists/${this.playlistId}/tracks`, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`
        }
      });

      const data = await res.json();

      if (!data || data.error) {
        console.warn("SpotifyService.getPlaylistTracks: respuesta no válida:", data);
        return null;
      }

      return data.items || [];
    } catch (err) {
      console.error("SpotifyService.getPlaylistTracks error:", err);
      return null;
    }
  }

  // 🎲 Canción random
  async getRandomSong() {
    const tracks = await this.getPlaylistTracks();

    if (!tracks || tracks.length === 0) {
      return null;
    }

    const random = tracks[Math.floor(Math.random() * tracks.length)];
    const track = random.track;

    if (!track) return null;

    // intenta extraer portada y preview
    const cover = (track.album && track.album.images && track.album.images[0] && track.album.images[0].url) || null;
    const preview = track.preview_url || null;

    return {
      name: track.name,
      artist: (track.artists && track.artists[0] && track.artists[0].name) || "—",
      url: (track.external_urls && track.external_urls.spotify) || null,
      preview,
      cover
    };
  }
}

export default new SpotifyService();
