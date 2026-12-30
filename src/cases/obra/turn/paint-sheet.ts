/**
 * Paints a sheet of the card on a canvas, as it is on the screen. A browser cannot lend the picture of
 * an element, so this reads where each word, drawing and line is and draws them again. It knows only
 * what the card uses.
 */

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
/** Room around the paper for the ivy, which grows out of it. */
export const marginOf = () => Math.ceil(2.6 * rem());

const PIECE = 110; // Side of the corners in the paper image, as in `border-image`.
const loaded = new Map<string, HTMLImageElement>();

const urlIn = (value: string) => /url\("?([^")]+)"?\)/.exec(value)?.[1];

/** Images of the style sheet, which are not in the page: the paper and the band of raffia. */
export async function loadImages(card: HTMLElement) {
  const [sheet, band] = [".carta-sheet", ".carta-raffia > i"].map((name) => card.querySelector(name));
  const urls = [sheet && getComputedStyle(sheet, "::before").borderImageSource, band && getComputedStyle(band).backgroundImage].flatMap((value) => urlIn(value ?? "") ?? []);
  await Promise.all(urls.filter((url) => !loaded.has(url)).map(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    loaded.set(url, image);
  }));
}

/** The handmade paper: corners, sides and middle, repeated a whole number of times as `round` does. */
function paintPaper(context: CanvasRenderingContext2D, sheet: HTMLElement) {
  const style = getComputedStyle(sheet, "::before");
  const image = loaded.get(urlIn(style.borderImageSource) ?? "");
  if (!image) throw new Error("the paper is not loaded");
  const side = parseFloat(style.borderTopWidth);
  const { offsetWidth: width, offsetHeight: height } = sheet;
  context.fillStyle = "#efe5cf";
  context.fillRect(side * 0.48, side * 0.48, width - side * 0.96, height - side * 0.96);

  const [insideX, insideY] = [image.naturalWidth - 2 * PIECE, image.naturalHeight - 2 * PIECE];
  const [spanX, spanY] = [width - 2 * side, height - 2 * side];
  const timesX = Math.max(1, Math.round(spanX / ((insideX * side) / PIECE)));
  const timesY = Math.max(1, Math.round(spanY / ((insideY * side) / PIECE)));
  // Each row or column: where it starts in the image and on the sheet, and its size in both.
  const along = (inside: number, span: number, times: number) => [
    [0, PIECE, 0, side],
    ...Array.from({ length: times }, (_, i) => [PIECE, inside, side + (i * span) / times, span / times]),
    [PIECE + inside, PIECE, side + span, side],
  ];
  for (const [fromY, tall, y, h] of along(insideY, spanY, timesY)) {
    for (const [fromX, wide, x, w] of along(insideX, spanX, timesX)) context.drawImage(image, fromX!, fromY!, wide!, tall!, x!, y!, w! + 0.4, h! + 0.4);
  }

  const fold = getComputedStyle(sheet, "::after");
  if (fold.content !== "none" && fold.backgroundImage.startsWith("linear")) {
    const [x, y, w, h] = [width / 2 - parseFloat(fold.width) / 2, parseFloat(fold.top), parseFloat(fold.width), parseFloat(fold.height)];
    context.fillStyle = gradient(context, fold.backgroundImage, x, w);
    context.fillRect(x, y, w, h);
  }
}

function gradient(context: CanvasRenderingContext2D, value: string, x: number, width: number) {
  const fill = context.createLinearGradient(x, 0, x + width, 0);
  const stops = [...value.matchAll(/((?:rgba?|color|oklch|oklab|lab)\([^)]*\)|transparent)\s*([\d.]+%)?/g)];
  const isClear = (colour: string) => colour === "transparent" || colour === "rgba(0, 0, 0, 0)";
  stops.forEach(([, colour, at], i) => {
    // For a canvas, transparent is black without opacity, and it would darken what is beside it.
    const beside = stops[i + 1]?.[1] ?? stops[i - 1]?.[1] ?? colour;
    const shown = isClear(colour!) ? beside!.replace(/^rgba?\(([\d.]+, [\d.]+, [\d.]+).*/, "rgba($1, 0)") : colour;
    fill.addColorStop(at ? parseFloat(at) / 100 : i / Math.max(1, stops.length - 1), shown!);
  });
  return fill;
}

/** The line that a pencil leaves under a name. */
function underline(context: CanvasRenderingContext2D, { x, bottom, width }: DOMRect, high: number) {
  const path = new Path2D();
  path.addPath(new Path2D("M1 5c38-3.6 78 2.2 118-.6 28-1.9 54-1.3 80-.4"), new DOMMatrix().translate(x, bottom - high).scale(width / 200, high / 8));
  context.strokeStyle = "#45413d";
  context.lineWidth = 2;
  context.lineCap = "round";
  context.stroke(path);
}

function paintBox(context: CanvasRenderingContext2D, element: Element, style: CSSStyleDeclaration, box: DOMRect) {
  const image = style.backgroundImage;
  if (image.includes("svg")) {
    if (!style.backgroundSize.startsWith("0")) [...element.getClientRects()].forEach((line) => underline(context, line, parseFloat(style.backgroundSize.split(" ")[1]!)));
    return;
  }
  const outline = new Path2D();
  const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius];
  outline.roundRect(box.x, box.y, box.width, box.height, radii.map((radius) => Math.min(parseFloat(radius) || 0, box.height / 2)));
  const strip = loaded.get(urlIn(image) ?? "");
  if (strip) {
    const wide = (strip.naturalWidth * box.height) / strip.naturalHeight;
    context.save();
    context.clip(outline);
    for (let x = box.x; x < box.right; x += wide) context.drawImage(strip, x, box.y, wide, box.height);
    context.restore();
  }
  context.fillStyle = image.includes("gradient") ? gradient(context, image, box.x, box.width) : style.backgroundColor;
  context.fill(outline);

  const [above, below] = [parseFloat(style.borderTopWidth), parseFloat(style.borderBottomWidth)];
  const line = below || above;
  if (!line) return;
  context.strokeStyle = below ? style.borderBottomColor : style.borderTopColor;
  context.lineWidth = line;
  if (above && below) {
    context.stroke(outline);
    return;
  }
  const isDotted = style.borderBottomStyle === "dotted";
  context.save();
  context.lineCap = isDotted ? "round" : "butt";
  context.setLineDash(isDotted ? [0, line * 2] : []);
  context.beginPath();
  const y = below ? box.bottom - line / 2 : box.y + line / 2;
  context.moveTo(box.x, y);
  context.lineTo(box.right, y);
  context.stroke();
  context.restore();
}

function paintImage(context: CanvasRenderingContext2D, image: HTMLImageElement, style: CSSStyleDeclaration, box: DOMRect) {
  if (!image.complete || !image.naturalWidth) return;
  const turn = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
  const [width, height] = [image.offsetWidth, image.offsetHeight];
  context.save();
  context.translate(box.x + box.width / 2, box.y + box.height / 2);
  context.rotate(Math.atan2(turn.b, turn.a));
  context.drawImage(image, -width / 2, -height / 2, width, height);
  context.restore();
}

function paintIcon(context: CanvasRenderingContext2D, icon: SVGSVGElement, opacity: number) {
  for (const shape of icon.querySelectorAll("path")) {
    const style = getComputedStyle(shape);
    const place = shape.getScreenCTM();
    const alpha = parseFloat(style.opacity) * opacity;
    if (!place || !alpha) continue;
    const path = new Path2D();
    path.addPath(new Path2D(shape.getAttribute("d")!), new DOMMatrix([place.a, place.b, place.c, place.d, place.e, place.f]));
    context.globalAlpha = alpha;
    context.strokeStyle = style.stroke;
    context.lineWidth = parseFloat(style.strokeWidth) * Math.hypot(place.a, place.b);
    context.lineCap = context.lineJoin = "round";
    context.stroke(path);
  }
}

const range = typeof document === "undefined" ? null : document.createRange();
function paintWords(context: CanvasRenderingContext2D, node: Text, parent: Element) {
  const style = getComputedStyle(parent);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ("letterSpacing" in context) context.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  context.fillStyle = style.color;
  const rise = Math.round(context.measureText("x").fontBoundingBoxAscent);
  for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
    range!.setStart(node, index);
    range!.setEnd(node, index + word.length);
    const box = range!.getClientRects()[0];
    if (!box) continue;
    context.fillText(word, box.x, box.y + rise);
  }
}

function paintInside(context: CanvasRenderingContext2D, parent: Element, opacity: number) {
  for (const node of parent.childNodes) {
    if (node instanceof Text) {
      if (node.data.trim()) {
        context.globalAlpha = opacity;
        paintWords(context, node, parent);
      }
      continue;
    }
    if (!(node instanceof Element)) continue;
    const style = getComputedStyle(node);
    const alpha = opacity * parseFloat(style.opacity);
    const box = node.getBoundingClientRect();
    // Without size: what is only for screen readers.
    if (!alpha || style.display === "none" || (style.display !== "contents" && (box.width <= 1 || box.height <= 0))) continue;
    context.globalAlpha = alpha;
    if (node instanceof SVGSVGElement) paintIcon(context, node, alpha);
    else if (node instanceof HTMLImageElement) paintImage(context, node, style, box);
    else {
      paintBox(context, node, style, box);
      paintInside(context, node, alpha);
    }
  }
}

/** The sheet with all that is written on it. */
export function paintSheet(sheet: HTMLElement, scale: number, margin: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((sheet.offsetWidth + 2 * margin) * scale);
  canvas.height = Math.round((sheet.offsetHeight + 2 * margin) * scale);
  // Inside the sheet its letters are as thin as those of the page.
  canvas.style.display = "none";
  sheet.append(canvas);
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  context.translate(margin, margin);
  paintPaper(context, sheet);
  const { x, y } = sheet.getBoundingClientRect();
  context.translate(-x, -y);
  paintInside(context, sheet, 1);
  canvas.remove();
  return canvas;
}
