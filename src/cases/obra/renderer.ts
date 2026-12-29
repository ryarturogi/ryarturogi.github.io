import MATERIALS from "../../assets/oconuco/obra/materials.webp?url";
import { ACESFilmicToneMapping, CanvasTexture, PCFShadowMap, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, Texture, WebGLRenderer } from "three";
import { writeDesign } from "./design";
import { House } from "./house";
import { cutFabrics, type Fabrics } from "./kit";
import { Land, wait } from "./land";
import { SCENERY } from "./places";
import { cameraAt, LENS, type View } from "./view";

const HORIZONS = import.meta.glob<string>("../../assets/oconuco/obra/horizon-*.webp", { eager: true, query: "?url", import: "default" });

/** Points of the screen that each point of the picture covers. A device that is late goes down one step. */
const SHARPNESS = [1, 0.8, 0.62, 0.48];

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${src} did not load`));
    image.src = src;
  });

/** What is on the screen at a moment. */
export interface Moment {
  view: View;
  /** It will be different in the next frame. */
  moving: boolean;
  /** The grass and the clouds go on moving when the building does not. */
  alive?: boolean;
}

/**
 * Draws a building with Three.js. The pieces, the grass and the trees are sent once to the graphics
 * card, so a frame only says where the camera is and how far the work has come.
 */
export class BuildingRenderer {
  private gl: WebGLRenderer;
  private camera = new PerspectiveCamera();
  private land: Land | null = null;
  private house: House | null = null;
  private fabrics: Fabrics | null = null;
  private horizons = new Map<string, { texture: Texture; ready: Promise<void> }>();
  private shown = "";
  private request = 0;
  private level = 0;
  private slow = 0;
  private last = 0;
  private skip = false;
  private isSeen = true;
  private frame = 0;
  /** The shadows are older than the building. */
  private isStale = false;
  private isShown = false;
  private destroyed = false;
  private size = [0, 0, 0];
  private detail = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768 ? 0.42 : 1;

  constructor(
    private canvas: HTMLCanvasElement,
    /** Gives the view of this moment, and whether it will still change. */
    private read: (now: number) => Moment,
    private onReady: () => void,
    private onLost: () => void,
  ) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    canvas.addEventListener("webglcontextlost", onLost);
    void this.load().catch((error) => {
      if (this.destroyed) return;
      console.error("[building]", error);
      onLost();
    });
  }

  private async load() {
    const { view } = this.read(performance.now());
    const [materials] = await Promise.all([loadImage(MATERIALS), this.horizon(SCENERY[view.place].horizon).ready]);
    if (this.destroyed) return;
    // Each of these takes a while, so the page can scroll between one and the next.
    this.fabrics = cutFabrics(materials, Math.min(8, this.gl.capabilities.getMaxAnisotropy()));
    await wait();
    if (this.destroyed) return;
    this.land = new Land(this.fabrics, (name) => this.horizon(name).texture, this.detail);
    await wait();
    if (this.destroyed) return;
    this.prepare(view);
    await wait();
    if (this.destroyed) return;
    // Everything is made ready in the background, so that the first frame does not stop the page.
    await this.gl.compileAsync(this.land.scene, this.camera);
    if (this.destroyed) return;
    this.isShown = true;
    this.wake();
  }

  /** The mountains of a landscape, which load once. */
  private horizon(name: string) {
    let horizon = this.horizons.get(name);
    if (!horizon) {
      const texture = new Texture();
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = RepeatWrapping;
      const ready = loadImage(HORIZONS[`../../assets/oconuco/obra/horizon-${name}.webp`]!).then((image) => {
        texture.image = image;
        texture.needsUpdate = true;
        this.wake();
      });
      horizon = { texture, ready };
      this.horizons.set(name, horizon);
    }
    return horizon;
  }

  private roomOf = (design: View["design"]) => cameraAt({ design, turn: 0, tilt: 0, zoom: 1 } as View, 1, 1).distance;

  /** Something changed: draw again. */
  wake = () => {
    // Away from the screen one frame is enough: it is there when the visitor arrives.
    if (this.isShown && !this.destroyed && (this.isSeen || !this.size[0])) this.request ||= requestAnimationFrame(this.draw);
  };

  /** The canvas is on the screen again. */
  show() {
    this.isSeen = true;
    this.wake();
  }

  rest() {
    this.isSeen = false;
    cancelAnimationFrame(this.request);
    this.request = 0;
  }

  destroy() {
    this.destroyed = true;
    this.rest();
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.house?.destroy();
    this.land?.destroy();
    for (const fabric of Object.values(this.fabrics ?? {}) as CanvasTexture[]) fabric.dispose();
    for (const { texture } of this.horizons.values()) texture.dispose();
    this.gl.dispose();
  }

  /** Builds the house of this design, if it is not the one already there. */
  private prepare({ design, place }: View) {
    const name = writeDesign(design);
    const land = this.land!;
    const moved = land.show(design, place, this.roomOf(design));
    if (name === this.shown) return moved;
    if (this.house) {
      this.house.group.removeFromParent();
      this.house.destroy();
    }
    this.house = new House(design, this.fabrics!);
    land.scene.add(this.house.group);
    this.shown = name;
    return true;
  }

  private draw = (now: number) => {
    this.request = 0;
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    const { view, moving, alive = false } = this.read(now);
    if (this.isSeen && (moving || alive)) this.request = requestAnimationFrame(this.draw);
    // Wind and clouds need half of the frames.
    this.skip = !moving && alive && !this.skip;
    if (this.skip) return;
    if (moving) this.measure(now - this.last);
    this.last = now;
    try {
      this.paint(view, clientWidth, clientHeight, now / 1000, moving);
    } catch (error) {
      console.error("[building]", error);
      this.onLost();
      return;
    }
    this.onReady();
  };

  /** Less work when several frames in a row take too long. */
  private measure(elapsed: number) {
    if (elapsed > 200) return;
    this.slow = elapsed > 22 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 7 && this.level < SHARPNESS.length - 1) {
      this.level++;
      this.slow = 0;
      this.land!.thin();
    }
  }

  private paint(view: View, width: number, height: number, seconds: number, moving: boolean) {
    const { gl, camera } = this;
    const ratio = Math.min(window.devicePixelRatio, this.detail < 1 ? 1.5 : 2) * SHARPNESS[this.level]!;
    if (this.size.join() !== [width, height, ratio].join()) {
      this.size = [width, height, ratio];
      gl.setPixelRatio(ratio);
      gl.setSize(width, height, false);
    }
    const changed = this.prepare(view);
    const { eye, aim } = cameraAt(view, width, height);
    camera.position.set(...eye);
    camera.lookAt(...aim);
    camera.fov = (Math.atan(height / Math.min(width, height) / LENS) * 360) / Math.PI;
    camera.aspect = width / height;
    camera.near = 0.3;
    camera.far = 300;
    camera.updateProjectionMatrix();
    // The building can stand to one side, and the words on the other.
    camera.projectionMatrix.elements[8] = -view.shiftX;
    camera.projectionMatrix.elements[9] = -view.shiftY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const { stretch = 1 } = view;
    if (this.house!.update(view) || changed || stretch !== 1) this.isStale = true;
    // Shadows cost as much as the picture, so while things move they follow every third frame.
    const cast = this.isStale && (!moving || changed || ++this.frame % 3 === 0);
    if (cast) this.isStale = false;
    this.house!.group.scale.setScalar(stretch);
    this.land!.update(view, seconds, cast);
    gl.render(this.land!.scene, camera);
  }
}
