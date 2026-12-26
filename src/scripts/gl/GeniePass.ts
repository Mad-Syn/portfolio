import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoBlending, NoColorSpace, Vector2, Vector4, type WebGLRenderer } from "three";
import { ScreenPass } from "./kit";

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
  g.fillStyle = "#0d1311"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#18211e"; g.fillRect(0, 0, W, 74);
  ["#d9534f", "#d4b475", "#45b48d"].forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.arc(44 + i * 40, 37, 11, 0, 7); g.fill(); });
  g.font = '500 26px "Plus Jakarta Sans Variable"'; g.fillStyle = "#9aa7a1"; g.textAlign = "center"; g.fillText("genie.frag", W / 2, 46); g.textAlign = "left";
  g.font = '400 28px "JetBrains Mono Variable"';
  CODE.forEach(([line, code], i) => {
    const y = 132 + i * 50;
    g.fillStyle = "#4c5a54"; g.fillText(String(i + 1).padStart(2, " "), 34, y);
    g.fillStyle = code ? "#eef3f0" : "#7f8f88"; g.fillText(line, 104, y);
    if (line.startsWith("float")) { g.fillStyle = "#d4b475"; g.fillText("float", 104, y); }
  });
  g.strokeStyle = "rgba(255,255,255,.24)"; g.lineWidth = 3; g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, 29); g.stroke();
  return c;
}

export interface GenieFrame { progress: number; win: [number, number, number, number]; target: [number, number, number, number] }

/** Draws the lab's window with the page's foreground context, then hands the pixels to the lab's 2D canvas. */
export class GeniePass {
  private readonly texture = new CanvasTexture(windowCanvas());
  private readonly uniforms = { winTex: { value: this.texture }, progress: { value: 0 }, winRect: { value: new Vector4() }, targetRect: { value: new Vector4() }, screenSize: { value: new Vector2() } };
  private readonly pass = new ScreenPass({ fragmentShader: FRAG, uniforms: this.uniforms, blending: NoBlending });
  constructor(private readonly renderer: WebGLRenderer) {
    this.texture.colorSpace = NoColorSpace;
    // The neck squeezes 1024 texels into a few pixels: without mipmaps the code lines break into noise there.
    this.texture.minFilter = LinearMipmapLinearFilter; this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 8;
  }
  draw(ctx: CanvasRenderingContext2D, f: GenieFrame) {
    const r = this.renderer, gl = r.domElement, out = ctx.canvas, ratio = r.getPixelRatio();
    const k = Math.min(1, gl.width / out.width, gl.height / out.height), w = Math.floor(out.width * k), h = Math.floor(out.height * k);
    this.uniforms.progress.value = f.progress;
    this.uniforms.winRect.value.set(...f.win); this.uniforms.targetRect.value.set(...f.target); this.uniforms.screenSize.value.set(w, h);
    r.setScissorTest(false);
    r.setViewport(0, 0, w / ratio, h / ratio);
    r.clear();
    this.pass.render(r);
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(gl, 0, gl.height - h, w, h, 0, 0, out.width, out.height);
    // Same task, so nothing of this ever reaches the page canvas.
    r.clear();
    r.setViewport(0, 0, gl.width / ratio, gl.height / ratio);
  }
  dispose() { this.pass.dispose(); this.texture.dispose(); }
}
