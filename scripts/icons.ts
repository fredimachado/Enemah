// Build all desktop icons from the same vector used by the plugin header.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const mark = readFileSync('assets/enemah-mark.svg', 'utf8');
const paths = mark.slice(mark.indexOf('  <path'), mark.indexOf('</svg>'));
const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 1200 1200">
  <title>Enemah</title>
  <rect width="1200" height="1200" rx="272" fill="#18282b"/>
  <g transform="translate(92 104)">
${paths}  </g>
</svg>
`;
writeFileSync('assets/enemah.svg', icon);

const browser = await chromium.launch();
const images = new Map<number, Buffer>();
try {
  const page = await browser.newPage({viewport: {width: 1024, height: 1024}});
  for (const size of [16, 20, 24, 32, 40, 48, 64, 96, 128, 256, 512, 1024]) {
    await page.setContent(`<style>body{margin:0}svg{width:${size}px;height:${size}px}</style>${icon}`);
    images.set(size, await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: size, height: size}}));
  }
} finally {
  await browser.close();
}
writeFileSync('assets/enemah.png', images.get(256)!);

// ICO stores a directory followed by each PNG at the indicated offset.
const windows = [...images].filter(([size]) => size <= 256);
const directory = Buffer.alloc(6 + windows.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(windows.length, 4);
let offset = directory.length;
windows.forEach(([size, png], index) => {
  const at = 6 + index * 16;
  directory[at] = directory[at + 1] = size === 256 ? 0 : size;
  directory.writeUInt16LE(1, at + 4);
  directory.writeUInt16LE(32, at + 6);
  directory.writeUInt32LE(png.length, at + 8);
  directory.writeUInt32LE(offset, at + 12);
  offset += png.length;
});
writeFileSync('assets/enemah.ico', Buffer.concat([directory, ...windows.map(([, png]) => png)]));

// ICNS stores one PNG per size and scale, with big-endian chunk lengths.
function chunk(type: string, data: Buffer) {
  const header = Buffer.alloc(8);
  header.write(type);
  header.writeUInt32BE(8 + data.length, 4);
  return Buffer.concat([header, data]);
}
const mac = {icp4: 16, icp5: 32, ic07: 128, ic08: 256, ic09: 512,
  ic11: 32, ic12: 64, ic13: 256, ic14: 512, ic10: 1024};
const entries = Object.entries(mac).map(([type, size]) => chunk(type, images.get(size)!));
writeFileSync('assets/enemah.icns', chunk('icns', Buffer.concat(entries)));
