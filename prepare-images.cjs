// Optional asset preparation: node prepare-images.cjs (requires sharp), then node build-cases.mjs.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

process.chdir(__dirname);
const sources = new Set(["assets/portrait.png", "assets/about-portrait.jpg"]);
for (const file of fs.readdirSync("cases").filter(name => name.endsWith(".json"))) {
  JSON.parse(fs.readFileSync(path.join("cases", file), "utf8"), (key, value) => {
    if (key === "src" && /^assets\/[\w/-]+\.(png|jpg|webp)$/.test(value)) sources.add(value);
    return value;
  });
}

async function prepare() {
  const variants = {};
  for (const src of [...sources].sort()) {
    // Flow charts and sequence posters are already compact and need precise alignment.
    if (src.endsWith("-flow.png") || src.endsWith("-preview.webp")) continue;
    const { width, height } = await sharp(src).metadata();
    const widths = src === "assets/portrait.png" ? [128, 256, 480]
      : src === "assets/about-portrait.jpg" ? [360, 640, 960]
      : width > height ? [480, 768, 1080, 1440, width]
      : [256, 480, 640, 840, width];
    const candidates = [];
    let limit = fs.statSync(src).size;
    for (const w of [...new Set(widths)].sort((a,b) => b-a)) {
      if (w > width || (src.endsWith(".webp") && w === width)) continue;
      const buffer = await sharp(src).resize(w).webp({quality: 90, effort: 5, smartSubsample: true}).toBuffer();
      if (buffer.length >= limit * .94) continue;
      const dest = src.replace("assets/", "assets/responsive/").replace(/\.\w+$/, "-"+w+".webp");
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.writeFileSync(dest, buffer);
      candidates.unshift(dest+" "+w+"w");
      limit = buffer.length;
    }
    if (!candidates.length) continue;
    if (widths.includes(width) && !candidates.at(-1).endsWith(" "+width+"w")) candidates.push(src+" "+width+"w");
    variants[src] = candidates.join(", ");
  }
  fs.writeFileSync("image-variants.json", JSON.stringify(variants, null, 2)+"\n");
}
prepare();
