import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, NoColorSpace, OrthographicCamera, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderer } from "three";

/** Port of ambxst/modules/effects/genie.frag. Constants and structure match the desktop shader line for line. */
const FRAG = /* glsl */ `
uniform sampler2D winTex; uniform float progress; uniform vec4 winRect, targetRect; uniform vec2 screenSize;
const float GENIE_PI = 3.14159265359;
void main() {
  vec2 uv = vec2(gl_FragCoord.x / screenSize.x, 1.0 - gl_FragCoord.y / screenSize.y);
  float p = clamp(progress, 0.0, 1.0);
  if (p >= 0.999) { gl_FragColor = vec4(0.0); return; }
  float wx = winRect.x, wy = winRect.y;
  float ww = max(0.001, winRect.z), wh = max(0.001, winRect.w);
  float tx = targetRect.x, tyTop = targetRect.y;
  float tw = max(0.004, targetRect.z);
  float tyBot = max(tyTop + 0.004, targetRect.w);
  float pinch = smoothstep(0.0, 0.36, p);
  float yBot = mix(wy + wh, tyBot, smoothstep(0.0, 0.40, p));
  float slide = pow(smoothstep(0.20, 1.0, p), 1.24);
  float yTop = mix(wy, tyTop, slide);
  float pyAA = 1.5 / max(1.0, screenSize.y);
  if (uv.y < yTop - pyAA || uv.y > yBot + pyAA || uv.y > tyBot + pyAA || yBot <= yTop + 0.0005) { gl_FragColor = vec4(0.0); return; }
  float s = clamp((uv.y - wy) / max(0.001, tyTop - wy), 0.0, 1.0);
  float sCurve = 0.5 - 0.5 * cos(GENIE_PI * s);
  float mouthHalf = tw * 0.5;
  float xL = mix(wx, tx - mouthHalf, pinch * sCurve);
  float xR = mix(wx + ww, tx + mouthHalf, pinch * sCurve);
  float spanX = max(0.0008, xR - xL);
  float u = (uv.x - xL) / spanX;
  float v = (uv.y - yTop) / max(0.0008, yBot - yTop);
  float pxAA = (1.6 / max(1.0, screenSize.x)) / spanX;
  float pvAA = (1.6 / max(1.0, screenSize.y)) / max(0.0008, yBot - yTop);
  float mask = smoothstep(0.0, pxAA, u) * smoothstep(0.0, pxAA, 1.0 - u) * smoothstep(0.0, pvAA, v) * smoothstep(0.0, pvAA, 1.0 - v);
  if (mask <= 0.001) { gl_FragColor = vec4(0.0); return; }
  vec4 col = texture2D(winTex, clamp(vec2(u, 1.0 - v), 0.0, 1.0));
  float curveShade = mix(1.0, 0.85 + 0.15 * sin(clamp(u, 0.0, 1.0) * GENIE_PI), pinch * sCurve * (1.0 - smoothstep(0.84, 1.0, p)));
  col.rgb *= curveShade;
  float rim = (1.0 - smoothstep(0.0, pxAA * 2.2, min(u, 1.0 - u))) * pinch * 0.22;
  col.rgb = mix(col.rgb, vec3(0.93, 0.91, 0.88), rim);
  float a = col.a * mask * (1.0 - smoothstep(0.92, 1.0, p));
  gl_FragColor = vec4(col.rgb * a, a);
}`;

const CODE = [
  ["// pinch closes before the tip lands", 0], ["float pinch = smoothstep(0.0, 0.36, p);", 1], ["float yBot  = mix(wy + wh, tyBot,", 1], ["              smoothstep(0.0, 0.40, p));", 1], ["", 1],
  ["// stationary S-curve funnel", 0], ["float s = (uv.y - wy) / (tyTop - wy);", 1], ["float sCurve = 0.5 - 0.5 * cos(PI * s);", 1], ["float xL = mix(wx, tx - mouthHalf,", 1], ["              pinch * sCurve);", 1],
] as const;

/** The window being minimized: a small editor showing the shader that bends it. */
function windowCanvas() {
  const W = 1024, H = 640, c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = W; c.height = H;
  g.beginPath(); g.roundRect(0, 0, W, H, 30); g.clip();
  g.fillStyle = "#0f0f0f"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#1f2224"; g.fillRect(0, 0, W, 74);
  ["#ffffff", "#8d9599", "#1f9ab8"].forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.arc(44 + i * 40, 37, 11, 0, 7); g.fill(); });
  g.font = '500 26px "Plus Jakarta Sans Variable"'; g.fillStyle = "#b6bcbf"; g.textAlign = "center"; g.fillText("genie.frag", W / 2, 46); g.textAlign = "left";
  g.font = '400 28px "JetBrains Mono Variable"';
  CODE.forEach(([line, code], i) => {
    const y = 132 + i * 50;
    g.fillStyle = "#5a6165"; g.fillText(String(i + 1).padStart(2, " "), 34, y);
    g.fillStyle = code ? "#ffffff" : "#8d9599"; g.fillText(line, 104, y);
    if (line.startsWith("float")) { g.fillStyle = "#1f9ab8"; g.fillText("float", 104, y); }
  });
  g.strokeStyle = "rgba(255,255,255,.24)"; g.lineWidth = 3; g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, 29); g.stroke();
  return c;
}

export interface GenieFrame { progress: number; win: [number, number, number, number]; target: [number, number, number, number] }

/** Draws the window on a small WebGL canvas of its own, then hands the pixels to the exhibit's 2D canvas. */
export class GenieScreen {
  private readonly renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
  private readonly scene = new Scene(); private readonly camera = new OrthographicCamera();
  private readonly uniforms: Record<string, { value: unknown }>;
  constructor() {
    const texture = new CanvasTexture(windowCanvas());
    texture.colorSpace = NoColorSpace;
    // The neck squeezes 1024 texels into a few pixels: without mipmaps the code lines break into noise there.
    texture.minFilter = LinearMipmapLinearFilter; texture.magFilter = LinearFilter; texture.anisotropy = 8;
    this.uniforms = { winTex: { value: texture }, progress: { value: 0 }, winRect: { value: new Vector4() }, targetRect: { value: new Vector4() }, screenSize: { value: new Vector2() } };
    const all = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new Mesh(all, new ShaderMaterial({ vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: FRAG, uniforms: this.uniforms, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.renderer.setClearColor(0, 0); this.renderer.setPixelRatio(1);
  }
  drawGenie(ctx: CanvasRenderingContext2D, f: GenieFrame) {
    const out = ctx.canvas, gl = this.renderer.domElement, u = this.uniforms;
    if (gl.width !== out.width || gl.height !== out.height) this.renderer.setSize(out.width, out.height, false);
    u.progress.value = f.progress; (u.winRect.value as Vector4).set(...f.win); (u.targetRect.value as Vector4).set(...f.target); (u.screenSize.value as Vector2).set(out.width, out.height);
    this.renderer.render(this.scene, this.camera);
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(gl, 0, 0);
  }
}
