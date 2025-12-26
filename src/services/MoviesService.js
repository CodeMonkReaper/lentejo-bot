import fs from "fs";
import path from "path";

const filePath = path.resolve("src/data/movies.json");

export default class MoviesService {

  static getAll() {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw || "[]");
  }

  static add(movie, stars) {
    const movies = this.getAll();

    movies.push({
      name: movie,
      stars: stars,
      addedAt: new Date().toISOString()
    });


    fs.writeFileSync(filePath, JSON.stringify(movies, null, 2));
  }
  static deleteByName(name) {
  const movies = this.getAll();

  const filtered = movies.filter(
    (m) => m.name.toLowerCase() !== name.toLowerCase()
  );

  if (filtered.length === movies.length) {
    return false; // No se encontró la película
  }

  fs.writeFileSync(filePath, JSON.stringify(filtered, null, 2));
  return true;
}
}
