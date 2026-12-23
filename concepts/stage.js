/* eslint-disable */
/* One WebGL renderer feeds every view on the page; each view is a plain 2D canvas. */
import { THREE, clamp } from './lib/util.js';
const FILES = { thread: './thread.js', darkroom: './darkroom.js', stepwell: './stepwell.js', shutter: './shutter.js' };
let gl;
export function renderer() {
  if (gl) return gl;
  gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.localClippingEnabled = true;
  gl.setPixelRatio(1); return gl;
}
const made = {};
export const world = id => made[id] ??= import(FILES[id]).then(m => m.create());

export async function draw(id, canvas, p, t, ptr = { x: 0, y: 0 }) {
  const w = await world(id), g = renderer(), W = canvas.width, H = canvas.height;
  g.setSize(W, H, false); g.toneMapping = w.tone ?? THREE.ACESFilmicToneMapping; g.toneMappingExposure = w.exposure ?? 1;
  w.frame({ p: clamp(p), t, aspect: W / H, ptr, renderer: g });
  g.render(w.scene, w.camera);
  const c = canvas.getContext('2d'); c.drawImage(g.domElement, 0, 0, W, H);
  if (w.vig) { /* the lamp's falloff, laid over photo and 3D alike */
    const [x, y, r, a] = w.vig, R = Math.hypot(W, H) * r, G = c.createRadialGradient(W * x, H * y, R * .12, W * x, H * y, R);
    G.addColorStop(0, 'rgba(6,6,8,0)'); G.addColorStop(1, `rgba(6,6,8,${a})`); c.fillStyle = G; c.fillRect(0, 0, W, H);
  }
}
