import * as THREE from 'three';
import type { QuayWall } from '../sim/env/quays';

/**
 * Waterfront lamps (graphics tranche 3): lamp posts along the towns' quay walls, lit from dusk, their heads glowing
 * (instanced sprites) and their light streaked across the water by the waves (the water's shader takes the nearest
 * few: water.ts setLamps). Positions are illustrative: a post every 24 m a metre back from the edge, as the heritage
 * posts along the embankments stand, not surveyed (E).
 */

export interface Lamp {
  /** East, north (m) and the lamp head's height (m ODN). */
  e: number;
  n: number;
  odn: number;
}

/** Spacing along the wall, setback from its edge and height of the lamp head above the quay (m; E). */
const SPACING_M = 24;
const SETBACK_M = 1.0;
const HEAD_M = 4.2;

/** Lamp posts along the quay walls, a post every SPACING_M along each wall (none on walls shorter than a spacing). */
export function quayLamps(walls: readonly QuayWall[]): Lamp[] {
  const out: Lamp[] = [];
  for (const w of walls) {
    // Along the wall's length: the first post half a spacing in, then every spacing.
    let next = SPACING_M / 2;
    let along = 0;
    for (let k = 1; k < w.line.length; k++) {
      const [ae, an] = w.line[k - 1]!;
      const [be, bn] = w.line[k]!;
      const len = Math.hypot(be - ae, bn - an);
      if (len < 1e-3) continue;
      const ue = (be - ae) / len;
      const un = (bn - an) / len;
      // The land is on the left going along the line.
      for (; next <= along + len; next += SPACING_M) {
        const s = next - along;
        out.push({ e: ae + ue * s - un * SETBACK_M, n: an + un * s + ue * SETBACK_M, odn: w.top + HEAD_M });
      }
      along += len;
    }
  }
  return out;
}

const glowVertex = /* glsl */ `
uniform float uScale;
uniform float uOn;
varying float vFade;
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // A head about half a metre across with its halo, never smaller than a few pixels (a lamp far off is a point).
  gl_PointSize = max(3.0, uScale * 1.6 / -mvPosition.z) * step(0.01, uOn);
  vFade = uOn;
  #include <fog_vertex>
}
`;
const glowFragment = /* glsl */ `
uniform vec3 uColour;
varying float vFade;
#include <fog_pars_fragment>
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  // A bright core and a soft halo (the lantern's glass and the glow round it in damp air).
  float a = exp(-r2 * 14.0) * 2.5 + exp(-r2 * 3.5) * 0.35;
  gl_FragColor = vec4(uColour * a * vFade, 1.0);
  #include <fog_fragment>
}
`;

/** The lamp posts and their glowing heads, in the land's frame (m ODN). */
export class WaterfrontLamps {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[];
  private readonly glow: THREE.ShaderMaterial;
  private readonly posts: THREE.InstancedMesh;
  private readonly lantern: THREE.MeshStandardMaterial;

  constructor(lamps: Lamp[], ground: (e: number, n: number) => number) {
    this.lamps = lamps;
    this.group.name = 'waterfront-lamps';
    // Posts: a dark green-black column and a lantern, instanced (a few hundred draw as one).
    const column = new THREE.CylinderGeometry(0.06, 0.1, 1, 6).translate(0, 0.5, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x14201b, roughness: 0.55, metalness: 0.5 });
    this.posts = new THREE.InstancedMesh(column, postMat, Math.max(1, lamps.length));
    this.lantern = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(1, 0.78, 0.48), emissiveIntensity: 0, roughness: 0.3 });
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), this.lantern, Math.max(1, lamps.length));
    const m = new THREE.Matrix4();
    const pos: number[] = [];
    lamps.forEach((l, i) => {
      const foot = ground(l.e, l.n);
      const h = Math.max(1, l.odn - foot - 0.25);
      m.makeScale(1, h, 1).setPosition(l.e, foot, -l.n);
      this.posts.setMatrixAt(i, m);
      m.makeTranslation(l.e, l.odn, -l.n);
      heads.setMatrixAt(i, m);
      pos.push(l.e, l.odn, -l.n);
    });
    this.posts.count = heads.count = lamps.length;
    this.posts.castShadow = true;
    this.posts.computeBoundingSphere();
    heads.computeBoundingSphere();
    this.glow = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 600 }, uOn: { value: 0 }, uColour: { value: new THREE.Color(1, 0.74, 0.42) } }]),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const points = new THREE.Points(g, this.glow);
    points.frustumCulled = false;
    this.group.add(this.posts, heads, points);
  }

  /** How far the lamps are on (0 … 1: on from dusk), and the picture's height in pixels (the glows' size). */
  set(on: number, viewportH: number): void {
    this.glow.uniforms.uOn!.value = on;
    this.glow.uniforms.uScale!.value = viewportH * 0.9;
    this.lantern.emissiveIntensity = 2.5 * on;
  }

  /**
   * The lamps nearest a point (three.js x, z; at most `max`), as world positions for the water's reflections: x, the
   * head's height above the water now (y), z, and 1; the rest zeroed.
   */
  nearest(x: number, z: number, waterLevel: number, out: Float32Array, max = 16): number {
    const best: [number, number][] = [];
    this.lamps.forEach((l, i) => {
      const d = (l.e - x) ** 2 + (-l.n - z) ** 2;
      if (best.length < max) best.push([d, i]);
      else if (d < best[best.length - 1]![0]) best[best.length - 1] = [d, i];
      else return;
      best.sort((a, b) => a[0] - b[0]);
    });
    out.fill(0);
    best.forEach(([, i], k) => {
      const l = this.lamps[i]!;
      out.set([l.e, l.odn - waterLevel, -l.n, 1], k * 4);
    });
    return best.length;
  }
}
