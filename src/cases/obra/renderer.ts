import MATERIALS from "../../assets/oconuco/obra/materials.webp?url";
import { ACESFilmicToneMapping, CanvasTexture, Object3D, PCFShadowMap, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, Texture, Vector4, WebGLRenderer, type Mesh } from "three";
import { decorOf, writeDesign, type Decor, type Design } from "./design";
import { Dissolve } from "./dissolve";
import { clear, type Interior } from "./furniture";
import { House } from "./house";
import { cutFabrics, type Fabrics } from "./kit";
import { Land } from "./land";
import { SCENERY } from "./places";
import { inSteps, type Steps } from "./steps";
import { cameraAt, distanceTo, LENS, sightOf, type Scene, type View } from "./view";

const HORIZONS = import.meta.glob<string>("../../assets/oconuco/obra/horizon-*.webp", { eager: true, query: "?url", import: "default" });

/** Points of the screen that each point of the picture covers. A device that is late goes down one step. */
const SHARPNESS = [1, 0.8, 0.62, 0.48];

/** The layer of the things that are being made ready, and how many of them go in each step. */
const [NEXT, STEP] = [1, 5];

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${src} did not load`));
    image.src = src;
  });

/** Some browsers do the work of a graphics card that is not there, and do not say so. The page would stop for seconds. */
function isDrawnByHand(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)));
}

/** The rooms of a house can change without raising it again. */
const houseOf = (design: Design) => writeDesign({ ...design, decor: undefined });
const nameOf = ({ place, design }: Scene) => `${place} ${houseOf(design)}`;

/** What is on the screen at a moment. */
export interface Moment {
  view: View;
  /** The scene that should be there, when it is another one. It appears as soon as it is made. */
  next?: Scene;
  /** It will be different in the next frame. */
  moving: boolean;
  /** The grass and the clouds go on moving when the building does not. */
  alive?: boolean;
  /** Somebody is about to go in, so the rooms are needed. */
  visited?: boolean;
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
  /** The houses that are ready: the one on the screen and the one that takes its place. */
  private houses = new Map<string, House>();
  /** The scenes that the graphics card already has. */
  private made = new Set<string>();
  /** The scene on the screen, and the one that the visitor should see. */
  private scene?: Scene;
  private wanted!: Scene;
  private isMaking = false;
  private furnishing: House | null = null;
  /** Rooms that are ready to take the place of the ones on the screen. */
  private arrival: { house: House; interior: Interior } | null = null;
  private dissolve = new Dissolve();
  /** Work that needs the canvas for a moment. The frame is drawn over it. */
  private chore: (() => void) | null = null;
  private fabrics: Fabrics | null = null;
  private horizons = new Map<string, { texture: Texture; ready: Promise<void> }>();
  private request = 0;
  private level = 0;
  private slow = 0;
  private last = 0;
  private skip = false;
  private isSeen = true;
  private frame = 0;
  /** The shadows are older than the building. */
  private isStale = false;
  /** The scene has not been drawn yet. */
  private isNew = false;
  private isShown = false;
  private destroyed = false;
  private size = [0, 0, 0];
  private isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private detail = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768 ? 0.42 : 1;

  constructor(
    private canvas: HTMLCanvasElement,
    /** Gives the view of this moment for the scene on the screen, and whether it will still change. */
    private read: (now: number, scene?: Scene) => Moment,
    private onReady: () => void,
    private onLost: () => void,
  ) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    if (isDrawnByHand(this.gl.getContext())) {
      this.gl.dispose();
      throw new Error("There is no graphics card");
    }
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    canvas.addEventListener("webglcontextlost", onLost);
    void this.load().catch(this.fail);
  }

  /** Nobody has to wait for the furniture. */
  hasRooms(decor?: Decor) {
    return !!this.house && (this.house.isEmpty || this.house.decor === decor);
  }

  private fail = (error: unknown) => {
    if (this.destroyed) return;
    console.error("[building]", error);
    this.onLost();
  };

  private async load() {
    const { view, next = view } = this.read(performance.now());
    this.wanted = next;
    const [materials] = await Promise.all([loadImage(MATERIALS), this.horizon(SCENERY[next.place].horizon).ready]);
    if (this.destroyed) return;
    await inSteps(this.start(materials), () => true, () => !this.destroyed);
    if (this.destroyed) return;
    await this.make(next);
    if (this.destroyed) return;
    this.change(next);
    // Everything is made ready in the background, so that the first frame does not stop the page.
    await Promise.all([this.gl.compileAsync(this.land!.scene, this.camera), this.dissolve.compile(this.gl)]);
    if (this.destroyed) return;
    this.isShown = true;
    this.wake();
    void this.makeAll();
  }

  /** What every scene needs. */
  private *start(materials: HTMLImageElement): Steps {
    this.fabrics = yield* cutFabrics(materials, Math.min(8, this.gl.capabilities.getMaxAnisotropy()));
    this.land = yield* Land.start(this.fabrics, (name) => this.horizon(name).texture, this.detail);
  }

  private isMade = (scene: Scene) => this.made.has(nameOf(scene)) && this.houses.has(houseOf(scene.design)) && !!this.land!.of(scene);

  /** Makes the scene that the visitor waits for, which can be another one by the end. */
  private async makeAll() {
    if (this.isMaking) return;
    this.isMaking = true;
    try {
      while (!this.destroyed && !this.isMade(this.wanted)) {
        await this.make(this.wanted);
        this.wake();
      }
    } catch (error) {
      this.fail(error);
    }
    this.isMaking = false;
  }

  /** Makes the house and the landscape of a scene and sends them to the graphics card, without stopping the page. */
  private async make(scene: Scene) {
    const { gl, camera } = this;
    const land = this.land!;
    const design = houseOf(scene.design);
    const isNeeded = () => !this.destroyed && nameOf(this.wanted) === nameOf(scene);
    const inTurns = (work: Steps) => inSteps(work, () => !this.scene || nameOf(this.wanted) !== nameOf(this.scene), isNeeded);

    const known = this.houses.get(design);
    const house = known ?? new House(scene.design, this.fabrics!);
    const leave = () => {
      if (known) return;
      house.group.removeFromParent();
      house.destroy();
    };
    const oldLand = land.of(scene);
    const isBuilt = await inTurns((function* () {
      if (!known) yield* house.raise();
      if (!oldLand) yield* land.make(scene, distanceTo(scene.design));
    })());
    if (!isBuilt) return leave();
    // The card makes one program for each number of lights, so only one lamp may count.
    if (!known) house.group.visible = !this.house;
    land.scene.add(house.group);

    const horizon = this.horizon(SCENERY[scene.place].horizon);
    await horizon.ready;
    if (!isNeeded()) return leave();
    gl.initTexture(horizon.texture);

    const objects: Object3D[] = [];
    for (const group of [known ? null : house.group, oldLand ? null : land.of(scene)!]) group?.traverse((object) => { if ((object as Mesh).material) objects.push(object); });
    const programs: Promise<unknown>[] = [];
    const isAsked = await inTurns((function* () {
      for (const object of objects) {
        programs.push(gl.compileAsync(object, camera, land.scene));
        yield;
      }
    })());
    await Promise.all(programs);
    if (!isAsked) return leave();
    for (let k = 0; k < objects.length; k += STEP) {
      if (!isNeeded()) return leave();
      await this.beforeFrame(() => this.send(objects.slice(k, k + STEP), house));
    }
    if (this.destroyed) return leave();
    this.houses.set(design, house);
    this.made.add(nameOf(scene));
  }

  /** Does a piece of work that spoils the canvas just before a frame, which covers it. */
  private beforeFrame(work: () => void) {
    return new Promise<void>((resolve, reject) => {
      this.chore = () => {
        this.chore = null;
        try {
          if (!this.destroyed) work();
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      if (this.isShown && this.isSeen) this.wake();
      else this.chore();
    });
  }

  /** Draws some things on a single point, so that the graphics card receives them. */
  private send(objects: Object3D[], house: House) {
    const { gl, camera } = this;
    const land = this.land!;
    const groups = [house.group, ...objects.map((object) => { let top = object; while (top.parent && top.parent !== land.scene) top = top.parent; return top; })];
    const before = [...new Set([...groups.slice(1), ...objects])].map((object) => ({ object, visible: object.visible, culled: object.frustumCulled }));
    for (const { object } of before) object.visible = true;
    for (const object of objects) {
      object.layers.enable(NEXT);
      object.frustumCulled = false;
    }
    land.lightLayer(NEXT);
    (this.house ?? house).lamp.layers.enable(NEXT);
    const viewport = gl.getViewport(new Vector4());
    camera.layers.set(NEXT);
    gl.setViewport(0, 0, 1, 1);
    land.changeShadows();
    gl.render(land.scene, camera);
    land.changeShadows();
    gl.setViewport(viewport);
    camera.layers.set(0);
    for (const object of objects) object.layers.disable(NEXT);
    for (const { object, visible, culled } of before) Object.assign(object, { visible, frustumCulled: culled });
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
    this.chore?.();
  }

  destroy() {
    this.destroyed = true;
    this.rest();
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    for (const house of this.houses.values()) house.destroy();
    this.land?.destroy();
    this.dissolve.destroy();
    if (this.arrival) clear(this.arrival.interior);
    for (const fabric of Object.values(this.fabrics ?? {}) as CanvasTexture[]) fabric.dispose();
    for (const { texture } of this.horizons.values()) texture.dispose();
    this.gl.dispose();
  }

  /** Makes the rooms of a house that somebody visits, and sends them before they are seen. */
  private async furnish(house: House, decor: Decor) {
    if (this.furnishing || this.arrival) return;
    this.furnishing = house;
    let made: Interior | null = null;
    try {
      await inSteps((function* () { made = yield* house.furnish(decor); })(), () => true, () => !this.destroyed && this.house === house);
      const interior = made as Interior | null;
      if (!interior) return;
      for (const texture of interior.textures) this.gl.initTexture(texture);
      await Promise.all([...interior.meshes, ...(house.isFurnished ? [] : [house.makeGlass()])].map((mesh) => this.gl.compileAsync(mesh, this.camera, this.land!.scene)));
      if (this.destroyed || this.house !== house) return clear(interior);
      if (house.isFurnished) this.arrival = { house, interior };
      else house.settle(interior);
    } catch (error) {
      // The house can be visited without furniture.
      console.error("[building]", error);
      if (made) clear(made);
      house.settle(null);
    } finally {
      this.furnishing = null;
      this.wake();
    }
  }

  /** Changes the scene on the screen for another one, which is already made. */
  private change(scene: Scene) {
    this.land!.show(scene);
    const house = this.houses.get(houseOf(scene.design))!;
    if (this.house && this.house !== house) {
      if (this.arrival) clear(this.arrival.interior);
      this.arrival = null;
      this.house.group.removeFromParent();
      this.house.destroy();
      for (const [name, one] of this.houses) if (one === this.house) this.houses.delete(name);
    }
    house.group.visible = true;
    this.house = house;
    this.scene = scene;
    this.isNew = true;
  }

  private draw = (now: number) => {
    this.request = 0;
    const isSpoiled = !!this.chore;
    this.chore?.();
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    const { view, moving, alive = false, visited = !!view.tour, next = view } = this.read(now, this.scene);
    this.wanted = next;
    const decor = decorOf(view.design);
    if (visited && decor && this.house!.decor !== decor && !this.house!.isEmpty) void this.furnish(this.house!, decor);
    const isOther = nameOf(next) !== nameOf(this.scene!);
    const isMade = isOther && this.isMade(next);
    if (isOther && !isMade) void this.makeAll();
    const { dissolve } = this;
    const changes = isMade && !dissolve.isOn;
    const { arrival } = this;
    const settles = !!arrival && !changes && !dissolve.isOn;
    const goes = moving || changes || settles || dissolve.isOn;
    if (this.isSeen && (goes || alive)) this.request ||= requestAnimationFrame(this.draw);
    // Wind and clouds need half of the frames.
    this.skip = !goes && !isSpoiled && alive && !this.skip;
    if (this.skip) return;
    // A frame that is late because a house is being made says nothing about the graphics card.
    if (goes && !isSpoiled && !this.isMaking && !this.furnishing) this.measure(now - this.last);
    this.last = now;
    try {
      this.paint(view, clientWidth, clientHeight, now / 1000, goes);
      dissolve.draw(this.gl, now);
      // This frame still shows the old scene. The next one starts from its picture.
      if (changes) {
        if (!this.isCalm) dissolve.keep(this.gl, now);
        this.change(next);
      } else if (settles) {
        if (!this.isCalm) dissolve.keep(this.gl, now);
        arrival.house.settle(arrival.interior);
        this.arrival = null;
        this.isStale = true;
      }
    } catch (error) {
      this.fail(error);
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
    const changed = this.isNew;
    this.isNew = false;
    const { tour } = view;
    if (tour) {
      camera.position.set(...tour.eye);
      camera.rotation.set(tour.pitch, tour.yaw, 0, "YXZ");
      camera.fov = (Math.atan(sightOf(width, height) / tour.lens) * 360) / Math.PI;
    } else {
      const { eye, aim } = cameraAt(view, width, height);
      camera.position.set(...eye);
      camera.lookAt(...aim);
      camera.fov = (Math.atan(height / Math.min(width, height) / LENS) * 360) / Math.PI;
    }
    camera.aspect = width / height;
    // Somebody in a room can have the face next to a wall.
    camera.near = tour ? (tour.inside > 0 ? 0.02 : 0.08) : 0.3;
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
