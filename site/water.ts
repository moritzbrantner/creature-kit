// Water that mirrors what stands beside it, broken by small waves that are a closed function of time.
// Copied from village-kit (site/water.ts, MIT), which has it from steampunk-kit. Here it fills a pool, with rings where
// animals drink.
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

const shader = {
  name: "canal",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, deep: { value: new THREE.Color("#121c18") }, lips: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 mirror; varying vec3 at;
    void main() { mirror = textureMatrix * vec4(position, 1.); at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color, deep; uniform sampler2D tDiffuse; uniform float time; uniform vec4 lips[8]; varying vec4 mirror; varying vec3 at;
    vec2 wave(vec2 p, vec2 way, float size, float pace) { float a = dot(p, way) * size + time * pace; return way * cos(a) * size; }
    void main() {
      vec2 p = at.xz;
      // Each wave bends the next a little, so that no line stays straight.
      p += .35 * vec2(sin(p.y * .7 + time * .3), sin(p.x * .5 - time * .23));
      // Small waves are finer than a pixel further away. They fade out there, before they turn into dots.
      float far = length(cameraPosition - at), fine = 1. / (1. + far * far * .012), finer = 1. / (1. + far * far * .05);
      vec2 slope = .0085 * wave(p, vec2(.8, .6), 1.3, .9) + .0062 * wave(p, vec2(-.5, .87), 2.3, 1.2) + .0036 * fine * wave(p + .2 * sin(p.yx * 1.3), vec2(.97, -.24), 5.1, 1.9) + .0022 * fine * wave(p + .16 * sin(p.yx * 2.1), vec2(-.35, -.94), 9.3, 2.7) + .0009 * finer * wave(p + .1 * sin(p.yx * 3.7), vec2(.6, -.8), 21., 4.1);
      // Rings run out from every mouth that touches the water.
      for (int i = 0; i < 8; i++) { vec2 d = at.xz - lips[i].xy; float r = length(d) + .001; slope += lips[i].z * .11 * d / r * sin(r * 26. - time * 7. + lips[i].w) * exp(-r * 1.5) * smoothstep(.02, .14, r); }
      vec3 normal = normalize(vec3(-slope.x, 1., -slope.y)), eye = normalize(cameraPosition - at);
      vec2 uv = mirror.xy / mirror.w + slope * vec2(.6, 1.5);
      vec3 seen = texture2D(tDiffuse, uv).rgb * .5 + .25 * texture2D(tDiffuse, uv + slope * 1.6 + .0015).rgb + .25 * texture2D(tDiffuse, uv - slope * 1.6 - .0015).rgb;
      float edge = pow(1. - max(dot(normal, eye), 0.), 4.);
      gl_FragColor = vec4(mix(deep, seen * color, clamp(.55 + .45 * edge, 0., 1.)), 1.);
    }`,
};
/** A sheet of water inside an outline. The land hides what lies outside the pool. */
export function water(at: [number, number], radius: number, level: number, { resolution = 1024 } = {}) {
  const geometry = new THREE.CircleGeometry(radius, 64); geometry.translate(at[0], -at[1], 0);
  const object = new Reflector(geometry, { textureWidth: resolution, textureHeight: resolution, clipBias: 0.002, shader, color: 0xe4eeea });
  object.rotation.x = -Math.PI / 2; object.position.y = level; object.name = "water"; object.userData.guide = true;
  const { uniforms } = object.material as THREE.ShaderMaterial, places = uniforms.lips.value as THREE.Vector4[];
  return { object, sample(time: number, lips: { x: number; z: number; strength: number }[] = []) { uniforms.time.value = time; places.forEach((p, i) => { const l = lips[i]; p.set(l?.x ?? 0, l?.z ?? 0, l?.strength ?? 0, i * 1.7); }); } };
}
