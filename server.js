import express from "express";
import fs from "node:fs";
import { seed, view, change } from "./desk.js";
const file = "desk.json";
let db = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : seed();
const app = express();
app.use(express.static("public"), express.json());
app.get("/api/desk", (req, res) =>
  res.set("Cache-Control", "no-store").json(view(db, req.query.fail === "1")),
);
app.post("/api/actions", (req, res) => {
  const next = structuredClone(db);
  let selected;
  try {
    selected = change(next, req.body);
  } catch {
    return res.sendStatus(409);
  }
  fs.writeFileSync(file + ".tmp", JSON.stringify(next, null, 2));
  fs.renameSync(file + ".tmp", file);
  db = next;
  res.json({ selected });
});
app.listen(3000, "127.0.0.1", () => console.log("http://127.0.0.1:3000"));
