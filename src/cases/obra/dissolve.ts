import { Camera, FramebufferTexture, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, type IUniform, type WebGLRenderer } from "three";

/** Milliseconds that one scene takes to give way to the next. */
const LONG = 900;

/** The last picture of a scene goes away in soft patches, like a cloud, over the scene that follows. */
export class Dissolve {
  private last = 0;
  private spent = LONG;
  private picture: FramebufferTexture | null = null;
  private uniforms: Record<string, IUniform> = { picture: { value: null }, time: { value: 0 }, wide: { value: 1 } };
  private scene = new Scene();
  private camera = new Camera();
  private sheet = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    // The picture already has the colours of the screen, so nothing changes them here.
    fragmentShader: /* glsl */ `
      uniform sampler2D picture;
      uniform float time, wide;
      varying vec2 vAt;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      void main() {
        vec2 p = vAt * vec2(wide, 1.0) * 2.2;
        float cloud = soft(p + 3.0) * 0.7 + soft(p * 2.7) * 0.3;
        float gone = smoothstep(cloud * 0.4, cloud * 0.4 + 0.6, time);
        gl_FragColor = vec4(texture2D(picture, (vAt - 0.5) * (1.0 - 0.03 * time) + 0.5).rgb, 1.0 - gone);
      }`,
  }));

  constructor() {
    this.sheet.frustumCulled = false;
    this.scene.add(this.sheet);
  }

  get isOn() {
    return this.spent < LONG;
  }

  /** Makes the program ready, so that the first change does not wait for it. */
  compile(gl: WebGLRenderer) {
    return gl.compileAsync(this.scene, this.camera);
  }

  /** Keeps the picture that was drawn in this same frame. */
  keep(gl: WebGLRenderer, now: number) {
    const { x, y } = gl.getDrawingBufferSize(new Vector2());
    if (this.picture?.image.width !== x || this.picture.image.height !== y) {
      this.picture?.dispose();
      this.picture = new FramebufferTexture(x, y);
      this.uniforms.picture!.value = this.picture;
      this.uniforms.wide!.value = x / y;
    }
    gl.copyFramebufferToTexture(this.picture);
    this.spent = 0;
    this.last = now;
  }

  /** Draws what is left of the picture over the new scene. */
  draw(gl: WebGLRenderer, now: number) {
    if (!this.isOn) return;
    // A late frame does not make it jump.
    this.spent += Math.min(34, now - this.last);
    this.last = now;
    this.uniforms.time!.value = Math.min(1, this.spent / LONG);
    gl.autoClear = false;
    gl.render(this.scene, this.camera);
    gl.autoClear = true;
  }

  destroy() {
    this.picture?.dispose();
    this.sheet.geometry.dispose();
    this.sheet.material.dispose();
  }
}
