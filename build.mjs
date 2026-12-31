import { readFileSync, mkdirSync, writeFileSync, cpSync, existsSync } from "node:fs";

// The letter and all the other words live in src/story.html.
// Set audio to '' to leave just the cassette illustration.
const year = "2027";
const audio = "assets/little-things.mp3";
const read = name => readFileSync("src/" + name, "utf8");
const hasMusic = Boolean(audio && existsSync(audio));
const story = read("story.html")
  .replaceAll("{{year}}", year)
  .replace("{{clock}}", () => read("clock.svg").replace("<svg ", '<svg class="is-waiting" aria-hidden="true" '))
  .replace("{{track}}", hasMusic ? audio : "")
  .replace("{{musicControls}}", hasMusic ? "" : "hidden")
  .replace(/{{([\w-]+)}}/g, (_, name) => read(name + ".svg"));
mkdirSync("dist", {recursive: true});
writeFileSync("dist/index.html", story);
for (const file of ["style.css","story.js"]) cpSync("src/" + file, "dist/" + file);
cpSync("assets", "dist/assets", {recursive:true});
console.log("Built the static garden in dist/");
