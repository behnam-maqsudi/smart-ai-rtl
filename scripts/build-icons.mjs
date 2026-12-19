// node scripts/build-icons.mjs   (نیاز: npm i -D sharp)
import sharp from "sharp";
import { readFile, mkdir } from "node:fs/promises";

const svg = await readFile("icons/icon.svg");
await mkdir("store-assets", { recursive: true });

// آیکون‌های manifest و toolbar: badge تمام‌قد
const small = await readFile("icons/icon-small.svg"); // نسخهٔ ساده و ضخیم‌تر برای ۱۶px
for (const n of [16, 32, 48, 96, 128]) {
  await sharp(n === 16 ? small : svg, { density: 384 }).resize(n, n).png({ compressionLevel: 9 }).toFile(`icons/icon-${n}.png`);
}

// آیکون فروشگاه: ۱۲۸ با badge ۹۶px و ۱۶px حاشیهٔ شفاف
const inner = await sharp(svg, { density: 384 }).resize(96, 96).png().toBuffer();
await sharp({ create: { width: 128, height: 128, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: inner, left: 16, top: 16 }])
  .png({ compressionLevel: 9 })
  .toFile("store-assets/icon-128.png");

console.log("done");
