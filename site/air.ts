// Mist over water at dawn: wide soft veils that drift. Their places are a closed function of time.
import { random } from "@moritzbrantner/asset-kit-core";
import * as THREE from "three";
import { noise3, smooth } from "./noise.ts";

let picture: THREE.CanvasTexture | undefined;
function veil() {
  if (picture) return picture;
  const W = 256, H = 128, canvas = document.createElement("canvas"), c = canvas.getContext("2d")!; canvas.width = W; canvas.height = H; const image = c.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x / W) * 2 - 1, v = (y / H) * 2 - 1, cloud = noise3(x / 38, y / 16, 1, 5) * 0.6 + noise3(x / 15, y / 8, 2, 6) * 0.4, a = smooth(1, 0.1, Math.hypot(u, v * 1.05)) * smooth(0.25, 0.75, cloud); image.data.set([255, 255, 255, 255 * a], (y * W + x) * 4); }
  c.putImageData(image, 0, 0); return picture = new THREE.CanvasTexture(canvas);
}
export function mist(at: [number, number], radius: number, options: { count?: number; color?: string; strength?: number; high?: number } = {}) {
  const { count = 18, color = "#ffe2c4", strength = 0.16, high = 1 } = options, object = new THREE.Group(), r = random("mist");
  const parts = Array.from({ length: count }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: veil(), color, transparent: true, depthWrite: false, opacity: 0, fog: false })), a = r() * 7, d = Math.sqrt(r()) * radius * 1.15; s.scale.set(r.range(3, 6.5), r.range(0.7, 1.5) * high, 1); s.userData.guide = true; object.add(s); return { s, x: Math.cos(a) * d, z: Math.sin(a) * d, y: r.range(0.15, 0.55) * high, p: r() * 7, w: r.range(0.03, 0.07) }; });
  object.name = "mist"; object.userData.guide = true;
  return { object, sample(t: number) { for (const q of parts) { q.s.position.set(at[0] + q.x + Math.sin(t * q.w + q.p) * 1.6, q.y, at[1] + q.z + Math.cos(t * q.w * 0.8 + q.p) * 1.2); q.s.material.opacity = strength * (0.6 + 0.4 * Math.sin(t * q.w * 2.3 + q.p * 2)); } } };
}
