import * as THREE from 'three';
import { NEUTRAL_HOOKS } from './materialFx';
import { CSM } from 'three/addons/csm/CSM.js';

/**
 * The sun: its direct light and shadows. On a real graphics card, cascaded shadow maps (three cascades out to
 * about 1 km) give the boat a crisp shadow and the town and woods theirs (houses on the streets, trees on the
 * hillsides). Under software rendering (CI, or a machine without a GPU) or when asked (?quality=low), one
 * shadow map follows the boat, as before. Visual only.
 *
 * Cascades replace the lighting code of every lit material (three.js's CSM), so each one must be set up before
 * it is first drawn: `prepare` walks the scene each frame and sets up any new material, keeping its own shader
 * changes (the buildings', terrain's and trees') and giving it its own program cache key.
 */

export type ShadowQuality = 'high' | 'low';

const names = new WeakMap<THREE.WebGLRenderer, string>();

/**
 * The graphics renderer's name (e.g. "ANGLE (Apple, M2)", "SwiftShader"), read once per renderer: asking the
 * graphics driver waits for all the drawing queued before it, which under software rendering takes seconds.
 */
export function rendererName(renderer: THREE.WebGLRenderer): string {
  let name = names.get(renderer);
  if (name === undefined) {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    names.set(renderer, name);
  }
  return name;
}

/**
 * The URL's choice (?quality=high|low) if any, else the graphics settings' (`preferred`), else high unless the
 * renderer is a software one.
 */
export function shadowQuality(renderer: THREE.WebGLRenderer, preferred?: ShadowQuality): ShadowQuality {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null;
  if (q === 'high' || q === 'low') return q;
  if (preferred) return preferred;
  return /swiftshader|llvmpipe|software|basic render/i.test(rendererName(renderer)) ? 'low' : 'high';
}

const MAX_FAR = 1100;

/**
 * How often each cascade's map is redrawn (frames) and on which frame of the cycle: the nearest every frame (the boat's
 * own shadow), the two farther ones, mostly the static woods, terrain and town, on alternate frames (graphics
 * tranche 4, E). A map not redrawn keeps the matrix it was drawn with, so a static shadow stays where it was.
 */
export const CASCADE_EVERY = [1, 2, 2] as const;
const CASCADE_PHASE = [0, 0, 1] as const;
/** A camera that has moved or turned this much since a cascade was drawn redraws it at once (E). */
const REDRAW_MOVE_M = 10;
const REDRAW_TURN = Math.cos((3 * Math.PI) / 180);

/** Whether a cascade is due on frame `frame`, or forced by the camera's move since it was drawn. */
export function cascadeDue(index: number, frame: number, movedM: number, turnCos: number): boolean {
  const every = CASCADE_EVERY[index] ?? 1;
  return frame % every === (CASCADE_PHASE[index] ?? 0) % every || movedM > REDRAW_MOVE_M || turnCos < REDRAW_TURN;
}

type Hook = THREE.Material['onBeforeCompile'];

export class SunLight {
  readonly quality: ShadowQuality;
  private readonly single?: THREE.DirectionalLight;
  private readonly csm?: CSM;
  private readonly done = new WeakSet<THREE.Material>();
  private readonly bases = new WeakMap<Hook, Hook>();
  /** The program key each of our hooks was made from (the material's own key before the cascades). */
  private readonly keys = new WeakMap<Hook, string>();
  /** Shared by every set-up material's shader: updated once a frame. */
  private readonly uniforms = { CSM_cascades: { value: [] as THREE.Vector2[] }, cameraNear: { value: 0.1 }, shadowFar: { value: MAX_FAR } };
  private readonly direction = new THREE.Vector3(0, 1, 0);
  private frame = 0;
  /** The camera's position and view direction when each cascade was last drawn. */
  private readonly drawnFrom: { at: THREE.Vector3; look: THREE.Vector3 }[] = [];
  private readonly look = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    quality: ShadowQuality,
    /** Shadow map size (pixels a side): 2048, or 4096 for the Ultra preset's finer shadows. */
    mapSize = 2048,
  ) {
    this.quality = quality;
    if (quality === 'high') {
      this.csm = new CSM({ camera, parent: scene, cascades: 3, maxFar: MAX_FAR, mode: 'practical', shadowMapSize: mapSize, lightIntensity: 3, lightNear: 1, lightFar: 4000, lightMargin: 400 });
      this.csm.fade = true;
      for (const l of this.csm.lights) {
        l.shadow.bias = -0.0002;
        l.shadow.normalBias = 0.04;
        // Redrawn when due (update), not every frame.
        l.shadow.autoUpdate = false;
        l.shadow.needsUpdate = true;
        this.drawnFrom.push({ at: new THREE.Vector3(Infinity, 0, 0), look: new THREE.Vector3() });
      }
    } else {
      const sun = new THREE.DirectionalLight(0xfff3e0, 2.2);
      sun.castShadow = true;
      sun.shadow.mapSize.set(mapSize, mapSize);
      sun.shadow.normalBias = 0.02;
      const sc = sun.shadow.camera;
      sc.left = -10;
      sc.right = 10;
      sc.top = 12;
      sc.bottom = -4;
      sc.near = 1;
      sc.far = 150;
      scene.add(sun, sun.target);
      this.single = sun;
    }
  }

  private get lights(): THREE.DirectionalLight[] {
    return this.csm ? this.csm.lights : [this.single!];
  }

  /** Direction towards the sun (unit), its intensity and colour; shadows only when it is bright enough. */
  set(dir: THREE.Vector3, intensity: number, colour: THREE.Color): void {
    this.direction.copy(dir).normalize();
    if (this.csm) this.csm.lightDirection.copy(this.direction).negate();
    for (const l of this.lights) {
      l.intensity = intensity;
      l.color.copy(colour);
      l.castShadow = intensity > 0.3;
    }
  }

  /** Each frame, before drawing: move the shadows with the view (and the boat). */
  update(focus: THREE.Vector3): void {
    if (this.single) {
      this.single.target.position.copy(focus);
      this.single.position.copy(focus).addScaledVector(this.direction, 60);
      return;
    }
    this.camera.updateMatrixWorld();
    this.csm!.update();
    const at = this.at.setFromMatrixPosition(this.camera.matrixWorld);
    this.camera.getWorldDirection(this.look);
    this.csm!.lights.forEach((l, i) => {
      const from = this.drawnFrom[i]!;
      if (!cascadeDue(i, this.frame, from.at.distanceTo(at), from.look.dot(this.look))) return;
      l.shadow.needsUpdate = true;
      from.at.copy(at);
      from.look.copy(this.look);
    });
    this.frame++;
    (this.csm as unknown as { _getExtendedBreaks(t: THREE.Vector2[]): void })._getExtendedBreaks(this.uniforms.CSM_cascades.value);
    this.uniforms.cameraNear.value = this.camera.near;
    this.uniforms.shadowFar.value = Math.min(this.camera.far, MAX_FAR);
    this.prepare(this.scene);
  }

  /** Set up any new lit material in `root` for the cascades now (the graphics check's probes, before drawing). */
  prepareNow(root: THREE.Object3D): void {
    if (this.csm) this.prepare(root);
  }

  /**
   * Whether a material has none of the simulator's own shader additions (buildings, terrain, trees, sails…), only
   * possibly the cascades' set-up: such a material can be redrawn with a simpler lighting model.
   */
  isPlain(m: THREE.Material): boolean {
    // Through the cascades' hook and any neutral one (the rain's wetness, materialFx.ts) to what is underneath.
    let h = m.onBeforeCompile;
    for (let i = 0; i < 6; i++) {
      const under = this.bases.get(h) ?? NEUTRAL_HOOKS.get(h);
      if (!under) break;
      h = under;
    }
    return h === THREE.Material.prototype.onBeforeCompile;
  }

  /** The camera's projection changed (resize): re-split the cascades. */
  resize(): void {
    this.csm?.updateFrustums();
  }

  /** Set up every lit material in the scene for the cascades (once each). */
  private prepare(root: THREE.Object3D): void {
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      if (Array.isArray(m)) m.forEach((x) => this.setup(x));
      else this.setup(m);
    });
  }

  private setup(m: THREE.Material): void {
    if (this.done.has(m)) return;
    this.done.add(m);
    if (!(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial)) return;
    // A clone of a set-up material carries our hook: start again from the original shader changes.
    const current = m.onBeforeCompile;
    const base = this.bases.get(current) ?? current;
    // The material's own key (its shader additions' keys, chained in materialFx.ts) and not only the hook's source:
    // two chained hooks have the same source text, and a shared key would give them the same program.
    const own = this.keys.get(current) ?? m.customProgramCacheKey();
    const key = `${own}|csm`;
    m.defines = { ...(m.defines ?? {}), USE_CSM: 1, CSM_CASCADES: this.csm!.cascades, CSM_FADE: '' };
    const uniforms = this.uniforms;
    const hook: Hook = function (this: THREE.Material, shader, renderer) {
      shader.uniforms.CSM_cascades = uniforms.CSM_cascades;
      shader.uniforms.cameraNear = uniforms.cameraNear;
      shader.uniforms.shadowFar = uniforms.shadowFar;
      base.call(this, shader, renderer);
    };
    this.bases.set(hook, base);
    this.keys.set(hook, own);
    m.onBeforeCompile = hook;
    m.customProgramCacheKey = () => key;
    m.needsUpdate = true;
  }
}
