// Optional offline art tool. Run npm ci here, then node render.mjs.
// No canvas dependency or frame calculations are needed by the game.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import { animator, motionKeys } from "./animator.mjs";
import art from "../../public/rebuilt-cards.json" with { type: "json" };

const root = fileURLToPath(new URL("../../public/", import.meta.url));
mkdirSync(root + "assets/card-loops", { recursive: true });
const width = 300,
  height = 420,
  frames = 32;

for (const key of motionKeys) {
  const { sheet, rect } = art[key];
  const crop = createCanvas(width, height);
  crop
    .getContext("2d")
    .drawImage(await loadImage(root + sheet), ...rect, 0, 0, width, height);
  const canvas = createCanvas(width, height),
    ctx = canvas.getContext("2d");
  const {
    paint,
    insets: [top, right, bottom, left],
  } = animator(key, crop.getContext("2d"), ctx);
  const data = Buffer.alloc(width * height * frames * 4);
  for (let i = 0; i < frames; i++) {
    paint(i / frames);
    // Leave borders and text transparent so they retain the original resolution.
    ctx.clearRect(0, 0, width, top);
    ctx.clearRect(0, height - bottom, width, bottom);
    ctx.clearRect(0, 0, left, height);
    ctx.clearRect(width - right, 0, right, height);
    data.set(
      ctx.getImageData(0, 0, width, height).data,
      i * width * height * 4,
    );
  }
  const output = root + "assets/card-loops/" + key + ".webp";
  await sharp(data, {
    raw: { width, height: height * frames, pageHeight: height, channels: 4 },
  })
    .webp({ quality: 85, effort: 3, loop: 0, delay: 42 })
    .toFile(output);
  const meta = await sharp(output).metadata();
  if (meta.pages !== frames || meta.loop !== 0)
    throw Error("Invalid loop " + key);
  console.log(key, meta.pages);
}
