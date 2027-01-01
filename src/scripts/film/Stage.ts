import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, type Mesh, type MeshStandardMaterial, type Object3D, PCFShadowMap, PMREMGenerator, Scene, type ShaderMaterial, SRGBColorSpace, type Texture, Vector3, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Screen } from "./Screen";
import { page } from "./Timeline";

/** One canvas over the page's words. It is transparent: white and black are the page's own background, so type can stand behind him. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly key = new DirectionalLight("#ffffff", 2.3);
  readonly rim = new DirectionalLight("#bfeaf5", 1.2);
  readonly sky = new HemisphereLight("#ffffff", "#aab4b8", 0.7);
  readonly screen: Screen;
  readonly lite: boolean;

  constructor(host: HTMLElement) {
    // The screen decides, not the window: a small window on a monitor may be enlarged at any moment.
    this.lite = Math.min(screen.width, screen.height) < 700;
    // Asked for here, so that a browser without WebGL 2 ends in the pictures quietly.
    const canvas = document.createElement("canvas"), context = canvas.getContext("webgl2", { antialias: false, alpha: true, powerPreference: "high-performance", stencil: false });
    if (!context) throw new Error("WebGL 2 is missing");
    const r = (this.renderer = new WebGLRenderer({ canvas, context, antialias: false, alpha: true }));
    r.outputColorSpace = SRGBColorSpace; r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    r.setClearColor(0, 0);
    // Asking the graphics card for error messages makes the page wait for it, for every shader. Only useful while writing one.
    r.debug.checkShaderErrors = import.meta.env.DEV;
    r.domElement.setAttribute("aria-hidden", "true");
    host.append(r.domElement);
    const pm = new PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture;
    this.scene.environmentIntensity = 0.42;
    pm.dispose();
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(this.lite ? 1024 : 1536);
    this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.02; this.key.shadow.radius = 5;
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target, this.sky);
    this.screen = new Screen(r, this.lite);
    this.resize();
  }

  resize() { this.screen.resize(page.w, page.deep); }

  /** The sun walks with the picture: its shadow map only ever covers what the camera looks at. */
  light(focus: Vector3, reach: number, dark: number, /** From which side: 1 as always, -1 from the other. */ side = 1) {
    const cam = this.key.shadow.camera;
    this.key.target.position.copy(focus);
    this.key.position.set(0.52 * side, 1.0, 0.62).multiplyScalar(reach * 2.2).add(focus);
    this.rim.target.position.copy(focus);
    this.rim.position.set(-0.8, 0.75, -0.9).multiplyScalar(reach * 2).add(focus);
    if (cam.right !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.near = reach * 0.2; cam.far = reach * 5; cam.updateProjectionMatrix(); this.key.shadow.normalBias = 0.004 * reach; }
    this.key.intensity = 2.3 - 0.7 * dark; this.rim.intensity = 1.0 + 3.6 * dark; this.sky.intensity = 0.75 - 0.5 * dark;
    this.scene.environmentIntensity = 0.42 - 0.20 * dark;
  }

  /** Sends every picture to the graphics card while nothing depends on it, so none of them costs a frame when it is first seen. */
  warm() {
    this.scene.traverse((o) => { const m = (o as Mesh).material; for (const x of m ? (Array.isArray(m) ? m : [m]) : []) for (const t of [(x as MeshStandardMaterial).map, (x as ShaderMaterial).uniforms?.uMap?.value as Texture | null, (x as ShaderMaterial).uniforms?.uCurve?.value as Texture | null]) if (t?.isTexture && t.image) this.renderer.initTexture(t); });
  }
  add(...o: Object3D[]) { this.scene.add(...o); }
}
