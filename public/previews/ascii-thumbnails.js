const storageKey = "pandora-ascii-crops-v1";
const data = JSON.parse(document.querySelector("#ascii-data").textContent);
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey) || "{}"); } catch { /* Preview works without browser storage. */ }
const gallery = document.querySelector(".gallery");
const cards = [];
const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const notice = document.querySelector(".notice");

function remember() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(cards.map(card => [card.item.id, card.crop]))));
    notice.textContent = "Crop adjustments saved in this browser.";
  } catch { notice.textContent = "Browser storage is unavailable; use Download crops to keep your adjustments."; }
}

function layout(card) {
  const width = card.stage.clientWidth, height = card.stage.clientHeight;
  const naturalWidth = card.item.columns * card.characterWidth;
  const naturalHeight = card.item.rows * 12;
  const fill = Math.max(width / naturalWidth, height / naturalHeight);
  const scale = fill * card.crop.zoom / 100;
  card.pre.style.fontSize = `${10 * scale}px`;
  card.pre.style.left = `${(width - naturalWidth * scale) * card.crop.x / 100}px`;
  card.pre.style.top = `${(height - naturalHeight * scale) * card.crop.y / 100}px`;
  for (const input of card.inputs) {
    input.value = card.crop[input.name];
    input.nextElementSibling.textContent = `${Math.round(card.crop[input.name])}%`;
  }
}

for (const [index, item] of data.entries()) {
  const node = document.querySelector("#card-template").content.cloneNode(true);
  const article = node.querySelector("article");
  article.dataset.asciiId = item.id;
  const heading = `Thumbnail ${String(index + 1).padStart(2, "0")}`;
  node.querySelector("h2").textContent = heading;
  node.querySelector(".metadata").textContent = `${item.id} · ${item.columns} × ${item.rows} characters`;
  const stage = node.querySelector(".art"), pre = node.querySelector("pre");
  stage.setAttribute("aria-label", heading + " ASCII preview");
  pre.textContent = item.text;
  const crop = saved?.[item.id] ?? item.crop;
  const card = { item, stage, pre, inputs: [...node.querySelectorAll("input")], crop: {
    zoom: clamp(crop?.zoom, 10, 220, 105), x: clamp(crop?.x, 0, 100, 50), y: clamp(crop?.y, 0, 100, 50),
  }};
  for (const input of card.inputs) {
    input.setAttribute("aria-label", `${heading} ${input.name}`);
    input.addEventListener("input", () => { card.crop[input.name] = Number(input.value); layout(card); remember(); });
  }
  node.querySelector("[data-fit]").addEventListener("click", () => {
    const width = stage.clientWidth, height = stage.clientHeight;
    const a = width / (item.columns * card.characterWidth), b = height / (item.rows * 12);
    card.crop = { zoom: Math.min(a, b) / Math.max(a, b) * 96, x: 50, y: 50 };
    layout(card); remember();
  });
  node.querySelector("[data-fill]").addEventListener("click", () => { card.crop = { zoom: 105, x: 50, y: 50 }; layout(card); remember(); });
  gallery.append(node);
  // Measure the installed system monospace font once; no downloaded font or image is needed.
  card.characterWidth = pre.getBoundingClientRect().width / item.columns;
  if (!Number.isFinite(crop?.zoom)) {
    const a = stage.clientWidth / (item.columns * card.characterWidth), b = stage.clientHeight / (item.rows * 12);
    card.crop.zoom = Math.min(a, b) / Math.max(a, b) * 96;
  }
  cards.push(card);
  new ResizeObserver(() => layout(card)).observe(stage);
  layout(card);
}

document.querySelectorAll("[data-palette]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("[data-palette]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  gallery.style.setProperty("--art-bg", `rgb(${button.dataset.bg})`);
  gallery.style.setProperty("--art-ink", `rgb(${button.dataset.ink})`);
}));
document.querySelector("#preview-size").addEventListener("change", event => gallery.classList.toggle("compact", event.target.value === "compact"));
document.querySelector("#download").addEventListener("click", () => {
  const content = Object.fromEntries(cards.map(card => [card.item.id, { file: card.item.file, ...card.crop }]));
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = "pandora-ascii-crops.json"; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
