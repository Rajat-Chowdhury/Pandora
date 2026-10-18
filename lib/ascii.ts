/** Content colours stay independent of the tag-coloured card border. */
export const ASCII_BACKGROUND = "rgb(28 28 28)";
export const ASCII_FOREGROUND = "rgb(247 244 237)";
export const asciiThumbSrc = (path: string) => `/api/thumbnail-ascii?path=${encodeURIComponent(path)}&v=4`;

// Original silhouettes: animals, organic/abstract forms and a little typographic surprise.
const MOTIFS = [
  ["          ######", "       ############", "##    ###############", "#### #################", "################..#####", "#######################", "#### #################", "##    ###############", "       ############", "          ######"],
  [" ###             ###", "######         ######", "########  #  ########", " ######## # ########", "  #################", "    #############", "     ###########", "   ###############", "  ######## ########", "  ######   ######", "   ####     ####"],
  [" ##           ##", "####         ####", "######     ######", "#################", "#################", "###..#######..###", "#################", "#######...#######", "  #############", "    #########"],
  ["    ###     ###", "   #####   #####", "   #####   #####", "    ####   ####", "    ####   ####", "    ###########", "   #############", "  ###..#####..###", "  ###############", "   ######.######", "    ###########", "      #######"],
  ["       #####", "      #######", "      #######", "  #### ##### ####", "###################", "###################", " #################", "   #############", "  ################", " ##################", "  ####### #######", "    ####   ####"],
  ["         ##", "        ####", "       ######", "####################", " ##################", "   ##############", "     ##########", "    ############", "   ##############", "   #####    #####", "   ###        ###"],
  [" #   #  #####", " #   #    #", " #   #    #", " #####    #", " #   #    #", " #   #    #", " #   #  #####"],
  ["    ####   ####", "  ###############", " #################", "###################", "###################", " #################", "  ###############", "    ###########", "      #######", "        ###", "         #"],
] as const;

function hashSeed(seed: string) {
  let hash = 0;
  for (const char of seed) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return hash;
}

function motifSvg(seed: string, background: string, foreground: string, width = 60, height = 38): string {
  const hash = hashSeed(seed), motif = MOTIFS[hash % MOTIFS.length];
  const cols = Math.max(...motif.map((row) => row.length));
  const unit = Math.min(width * 0.82 / cols, height * 0.82 / motif.length);
  const left = (width - cols * unit) / 2, top = (height - motif.length * unit) / 2;
  const phase = (hash % 1000) / 137;
  const terrain = (hash >>> 4) % 3 === 0;
  // Warped stationary fields give the glyphs relief without a repeating diagonal pattern.
  const relief = (x: number, y: number) => {
    const ridge = Math.sin(x * 11 + Math.sin(y * 7 + phase) * 1.8 + phase);
    const folds = Math.cos(y * 13 - Math.sin(x * 8 - phase) * 1.6);
    const peak = Math.exp(-((x - 0.12) ** 2 * 5 + (y + 0.08) ** 2 * 8));
    return Math.max(0, Math.min(1, 0.38 + ridge * 0.22 + folds * 0.15 + peak * 0.25));
  };
  const ramps = [".,`'", "-=+~^/", "ixvonz*", "AXOK#%@"];
  let rows = "";
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = (x / width - 0.5) * 2, ny = (y / height - 0.5) * 2;
      const density = relief(nx, ny);
      const warp = Math.sin(ny * 5 + phase) * 0.6;
      const mx = Math.floor((x - left + warp) / unit), my = Math.floor((y - top) / unit);
      const envelope = Math.max(0, 1 - (nx / 0.92) ** 4 - (ny / 0.9) ** 4);
      const inside = terrain ? envelope * density > 0.16 : motif[my]?.[mx] === "#";
      if (!inside) continue;
      let cell = (hash ^ Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263)) >>> 0;
      cell = Math.imul(cell ^ (cell >>> 13), 1274126177) >>> 0;
      const characters = ramps[Math.min(3, Math.floor(density * 4))];
      const glyph = characters[cell % characters.length];
      const alpha = (0.2 + density * 0.75) * (terrain ? Math.min(1, envelope * 3) : 1);
      rows += `<text x="${x * 6}" y="${y * 8 + 7}" opacity="${alpha.toFixed(2)}">${glyph}</text>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" data-motif="${hash % MOTIFS.length}" data-relief="${terrain ? "terrain" : "silhouette"}" width="${width * 6}" height="${height * 6}" viewBox="0 0 ${width * 6} ${height * 8}" preserveAspectRatio="none"><rect width="${width * 6}" height="${height * 8}" fill="${background}"/><g fill="${foreground}" opacity="1" font-family="monospace" font-size="8" xml:space="preserve">${rows}</g></svg>`;
}

/** Choose a stable motif per inspiration; sample only its palette, not its silhouette. */
export function asciiSvg(rgb: Uint8Array, width: number, height: number, seed = ""): string {
  if (width < 1 || height < 1 || rgb.length !== width * height * 3) throw new Error("Invalid RGB sample");
  const counts = new Map<string, { count: number; colour: string }>();
  for (let i = 0; i < rgb.length; i += 3) {
    const pixel = [rgb[i], rgb[i + 1], rgb[i + 2]];
    const key = pixel.map((v) => Math.min(255, Math.round(v / 32) * 32)).join(" ");
    counts.set(key, { count: (counts.get(key)?.count ?? 0) + 1, colour: pixel.join(" ") });
  }
  const background = [...counts.values()].sort((a, b) => b.count - a.count)[0].colour;
  const bg = background.split(" ").map(Number);
  let foreground = "", distance = 0;
  for (let i = 0; i < rgb.length; i += 3) {
    const pixel = [rgb[i], rgb[i + 1], rgb[i + 2]];
    const contrast = pixel.reduce((sum, v, c) => sum + (v - bg[c]) ** 2, 0);
    if (contrast > distance) { distance = contrast; foreground = pixel.join(" "); }
  }
  if (distance < 3000) foreground = bg.reduce((a, b) => a + b) > 384 ? "28 28 28" : "247 244 237";
  return motifSvg(seed, `rgb(${background})`, `rgb(${foreground})`, width, height);
}

export const fallbackAscii = (seed: string) => motifSvg(seed, ASCII_BACKGROUND, ASCII_FOREGROUND);
export const fallbackAsciiSrc = (seed: string) => `data:image/svg+xml,${encodeURIComponent(fallbackAscii(seed))}`;
