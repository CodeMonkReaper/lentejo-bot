import express from "express";
import fetch from "node-fetch";
import open from "open";
import dotenv from "dotenv";

dotenv.config();

const app = express();

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

// Scopes necesarios para playlists colaborativas
const scopes = "playlist-read-private playlist-read-collaborative";

// 🔐 Login
app.get("/login", (req, res) => {
  const authUrl =
    "https://accounts.spotify.com/authorize?" +
    new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      scope: scopes,
      redirect_uri: redirectUri
    });

  res.redirect(authUrl);
});

// 🔄 Callback con debug
app.get("/callback", async (req, res) => {
  try {
    const code = req.query.code;

    const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri
      })
    });

    const data = await tokenRes.json();

    console.log("\n📡 STATUS:", tokenRes.status);
    console.log("📦 BODY:", data);

    if (data.refresh_token) {
      console.log("\n✅ TU REFRESH TOKEN:\n");
      console.log(data.refresh_token);
      res.send("✅ Token generado. Revisa la consola.");
    } else {
      console.log("\n❌ Spotify NO devolvió refresh_token");
      res.send("❌ Error al generar token. Mira la consola.");
    }
  } catch (err) {
    console.error("❌ Error en callback:", err);
    res.send("❌ Error inesperado. Revisa la consola.");
  }
});

// 🚀 Iniciar servidor
app.listen(8888, () => {
  const url = "http://127.0.0.1:8888/login";
  console.log(`🌐 Abre en tu navegador: ${url}`);
  open(url);
});
