import { readFile, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const iconSvg = await readFile("public/thr-app-icon.svg");
const icon = (size) => sharp(iconSvg).resize(size, size).png().toBuffer();
const maskable = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#111111" } })
  .composite([{ input: await sharp(iconSvg).resize(392, 392).png().toBuffer(), gravity: "centre" }])
  .png().toBuffer();

await writeFile("src/app/icon.svg", iconSvg);
await Promise.all([
  writeFile("public/thr-icon-192.png", await icon(192)),
  writeFile("public/thr-icon-512.png", await icon(512)),
  writeFile("public/thr-icon-maskable.png", maskable),
  writeFile("src/app/apple-icon.png", await icon(180)),
  writeFile("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", await icon(1024)),
]);

const faviconSizes = [16, 32, 48];
const faviconPngs = await Promise.all(faviconSizes.map(icon));
const header = Buffer.alloc(6 + faviconSizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(faviconSizes.length, 4);
let offset = header.length;
for (let i = 0; i < faviconSizes.length; i++) {
  const pos = 6 + i * 16;
  header.writeUInt8(faviconSizes[i], pos);
  header.writeUInt8(faviconSizes[i], pos + 1);
  header.writeUInt16LE(1, pos + 4);
  header.writeUInt16LE(32, pos + 6);
  header.writeUInt32LE(faviconPngs[i].length, pos + 8);
  header.writeUInt32LE(offset, pos + 12);
  offset += faviconPngs[i].length;
}
await writeFile("src/app/favicon.ico", Buffer.concat([header, ...faviconPngs]));

const foregroundSvg = iconSvg.toString().replace('<rect width="512" height="512" rx="108" fill="#111111"/>', "").replace('viewBox="0 0 512 512"', 'viewBox="-128 -128 768 768"');
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [density, scale] of Object.entries(densities)) {
  const dir = `android/app/src/main/res/mipmap-${density}`;
  const launcherSize = Math.round(48 * scale);
  const foregroundSize = Math.round(108 * scale);
  await writeFile(`${dir}/ic_launcher.png`, await icon(launcherSize));
  await writeFile(`${dir}/ic_launcher_round.png`, await sharp(iconSvg).resize(launcherSize, launcherSize).composite([{ input: Buffer.from(`<svg width="${launcherSize}" height="${launcherSize}"><circle cx="${launcherSize / 2}" cy="${launcherSize / 2}" r="${launcherSize / 2}" fill="#fff"/></svg>`), blend: "dest-in" }]).png().toBuffer());
  await writeFile(`${dir}/ic_launcher_foreground.png`, await sharp(Buffer.from(foregroundSvg)).resize(foregroundSize, foregroundSize).png().toBuffer());
}

const splashDirs = ["ios/App/App/Assets.xcassets/Splash.imageset", "android/app/src/main/res/drawable", ...Object.keys(densities).flatMap((density) => [`android/app/src/main/res/drawable-port-${density}`, `android/app/src/main/res/drawable-land-${density}`])];
for (const dir of splashDirs) {
  let filenames;
  try { filenames = await readdir(dir); } catch { continue; }
  for (const filename of filenames.filter((name) => name.startsWith("splash") && name.endsWith(".png"))) {
    const path = `${dir}/${filename}`;
    const { width, height } = await sharp(path).metadata();
    const markSize = Math.round(Math.min(width, height) * 0.7);
    const mark = await sharp(Buffer.from(foregroundSvg)).resize(markSize, markSize).png().toBuffer();
    const splash = await sharp({ create: { width, height, channels: 3, background: "#111111" } })
      .composite([{ input: mark, gravity: "centre" }]).png().toBuffer();
    await writeFile(path, splash);
  }
}
