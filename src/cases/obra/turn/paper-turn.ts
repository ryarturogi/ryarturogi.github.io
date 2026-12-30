import { bendLeaf, COLUMNS, NUMBERS, ROWS } from "./leaf";
import { loadImages, marginOf, paintSheet } from "./paint-sheet";
import { BLUR_FRAGMENT, FLAT_VERTEX, HALF_FRAGMENT, LEAF_FRAGMENT, LEAF_VERTEX, SHADOW_FRAGMENT, SHADOW_VERTEX } from "./shaders";

/** Space around the card for the paper that comes towards the reader. */
const REACH = 16;
/** Where the card stays under the names of the pages, in px from the top. */
const CARD_TOP = 70;
const MOST_PIXELS = 4_500_000;

interface Turn {
  /** The page that is read first. Its right half goes over the fold. */
  first: HTMLElement;
  /** The page after it, which is under the first one and on the back of its leaf. */
  second: HTMLElement;
  isForward: boolean;
  milliseconds: number;
  onEnd: () => void;
}
export interface PaperTurn {
  /** Draws the pages over the card and turns the leaf. Returns false when this browser cannot. */
  start: (turn: Turn) => boolean;
  /** Gives the memory of the drawing back when the card is no longer on the page. */
  dispose: () => void;
}

/** Turns the pages of the card as handmade paper: they bend, show their back and leave a shadow. */
export async function createPaperTurn(pile: HTMLElement): Promise<PaperTurn | null> {
  const canvas = document.createElement("canvas");
  // Without a graphics card the processor would draw it, too slowly: there the pages turn with the style sheet.
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  await loadImages(pile);
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.paper = "";
  Object.assign(canvas.style, { position: "absolute", zIndex: "2", pointerEvents: "none", maxWidth: "none" });

  const program = (vertex: string, fragment: string) => {
    const made = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    ["cell", "point", "normal"].forEach((name, index) => gl.bindAttribLocation(made, index, name));
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error("the paper cannot be drawn");
    const places = new Map<string, WebGLUniformLocation | null>();
    return { made, at: (name: string) => places.get(name) ?? places.set(name, gl.getUniformLocation(made, name)).get(name)! };
  };
  const leaf = program(LEAF_VERTEX, LEAF_FRAGMENT);
  const shade = program(SHADOW_VERTEX, SHADOW_FRAGMENT);
  const half = program(FLAT_VERTEX, HALF_FRAGMENT);
  const blur = program(FLAT_VERTEX, BLUR_FRAGMENT);

  const cells: number[] = [];
  const triangles: number[] = [];
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      cells.push(column / COLUMNS, row / ROWS);
      const at = row * (COLUMNS + 1) + column;
      const below = at + COLUMNS + 1;
      if (row < ROWS && column < COLUMNS) triangles.push(at, below, at + 1, at + 1, below, below + 1);
    }
  }
  const bent = new Float32Array((COLUMNS + 1) * (ROWS + 1) * NUMBERS);
  const [grid, places, square] = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  const fill = (buffer: WebGLBuffer, numbers: Float32Array, usage: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, numbers, usage);
  };
  fill(grid, new Float32Array(cells), gl.STATIC_DRAW);
  fill(square, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);

  const texture = () => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return made;
  };
  const [front, back] = [texture(), texture()];
  const soften = [0, 1].map(() => ({ image: texture(), frame: gl.createFramebuffer() }));
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const upload = (into: WebGLTexture, picture: HTMLCanvasElement) => {
    gl.bindTexture(gl.TEXTURE_2D, into);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  };
  const use = (unit: number, image: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, image);
  };

  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };

  const start: PaperTurn["start"] = ({ first, second, isForward, milliseconds, onEnd }) => {
    stop();
    if (gl.isContextLost()) return false;
    const { y: top, width, height } = pile.getBoundingClientRect();
    // The writing grows with the screen, and the ivy with it.
    const margin = marginOf();
    const around = margin + REACH;
    const [wide, tall] = [width + 2 * around, height + 2 * around];
    const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (wide * tall)));
    gl.activeTexture(gl.TEXTURE0);
    try {
      upload(front, paintSheet(first, scale, margin));
      upload(back, paintSheet(second, scale, margin));
    } catch {
      // A narrow screen has another paper, which is there for the next page.
      void loadImages(pile).catch(() => {});
      return false;
    }
    const [pixelsX, pixelsY] = [Math.round(wide * scale), Math.round(tall * scale)];
    if (canvas.width !== pixelsX || canvas.height !== pixelsY) Object.assign(canvas, { width: pixelsX, height: pixelsY });
    Object.assign(canvas.style, { left: `${-around}px`, top: `${-around}px`, width: `${wide}px`, height: `${tall}px` });
    const [smallX, smallY] = [Math.ceil(wide / 4), Math.ceil(tall / 4)];
    for (const { image, frame: target } of soften) {
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, smallX, smallY, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    }
    const long = width / 2 + margin;
    const seen = Math.min(height, Math.max(window.innerHeight - Math.max(top, CARD_TOP), 200));

    const drawLeaf = ({ made, at }: typeof leaf, eye: number) => {
      gl.useProgram(made);
      gl.bindBuffer(gl.ARRAY_BUFFER, grid);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      for (const index of [1, 2]) {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, 3, gl.FLOAT, false, NUMBERS * 4, (index - 1) * 12);
      }
      gl.uniform2f(at("room"), wide, tall);
      gl.uniform2f(at("fold"), wide / 2, around);
      // Seen from far, so that the page that stands up is hardly larger than the card.
      gl.uniform3f(at("eye"), wide / 2, eye, long * 26);
      gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
    };
    const drawFlat = ({ made, at }: typeof leaf, image: WebGLTexture, area: [number, number, number, number]) => {
      gl.useProgram(made);
      gl.bindBuffer(gl.ARRAY_BUFFER, square);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      use(0, image);
      gl.uniform4f(at("area"), ...area);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const drawBlur = (image: WebGLTexture, reachX: number, reachY: number, border: number) => {
      gl.useProgram(blur.made);
      gl.uniform2f(blur.at("reach"), reachX, reachY);
      gl.uniform4f(blur.at("limits"), border / wide, border / tall, 1 - border / wide, 1 - border / tall);
      drawFlat(blur, image, [0, 0, 1, 1]);
    };
    const draw = (moment: number) => {
      fill(places, bendLeaf(moment, { long, top: -margin, bottom: height + margin, seen }, bent), gl.DYNAMIC_DRAW);
      // The page can scroll while the paper turns, and it is always seen from the middle of the screen.
      const eye = window.innerHeight / 2 - pile.getBoundingClientRect().top + around;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.viewport(0, 0, smallX, smallY);
      gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, soften[0]!.frame);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Two layers of the same sheet do not make the shadow darker.
      gl.blendEquation(gl.MAX);
      drawLeaf(shade, eye);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, soften[1]!.frame);
      drawBlur(soften[0]!.image, 1.1 / smallX, 0, -around);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pixelsX, pixelsY);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const edge = around - margin;
      drawFlat(half, front, [edge / wide, edge / tall, long / wide, (height + 2 * margin) / tall]);
      drawBlur(soften[1]!.image, 0, 1.1 / smallY, around + 8);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(leaf.made);
      use(1, back);
      use(0, front);
      gl.uniform1i(leaf.at("front"), 0);
      gl.uniform1i(leaf.at("back"), 1);
      drawLeaf(leaf, eye);
    };

    draw(isForward ? 0 : 1);
    pile.append(canvas);
    let began = 0;
    frame = requestAnimationFrame(function move(time) {
      began ||= time;
      const t = Math.min((time - began) / milliseconds, 1);
      // Quick to leave the page, slow to lie down on the other one.
      const gone = 1 - (1 - t) ** 1.35;
      draw(isForward ? gone : 1 - gone);
      if (t < 1) frame = requestAnimationFrame(move);
      else {
        onEnd();
        stop();
      }
    });
    return true;
  };
  const dispose = () => {
    stop();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  return { start, dispose };
}
