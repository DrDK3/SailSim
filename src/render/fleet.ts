import * as THREE from 'three';
import { clubBurgeeTexture } from './clubBurgees';
import { raceClub } from '../sim/race/class1866';
import { disposeObject } from './dispose';
import type { BoatParams } from '../sim/boat/params';
import { easeRide, lerpAngle, nedToThree, orientBoat, rideWaves, type WaveRide } from './frames';
import { makeLabel } from './labels';
import { SquibModel, sailFill } from './squibModel';
import { makeGhost } from './ghostLook';
import type { SpinnakerPose } from './spinnakerView';
import type { DamageLook } from './damageView';
import { HullFoam, WakeTrail, type SeaUniforms } from './boatWater';
import type { WakeMap } from './wakeMap';

/** The state of one fleet boat the renderer needs (two of these are interpolated per frame). */
export interface FleetPose {
  id: string;
  n: number;
  e: number;
  heading: number;
  heel: number;
  boomMain: number;
  boomJib: number;
  mainSide: number;
  jibSide: number;
  mainLuff: number;
  jibLuff: number;
  /** Each sail's own apparent wind angle (rad, > 0 from starboard): which way it fills. */
  mainAwa: number;
  jibAwa: number;
  rudder: number;
  crewY: number;
  crewTo: number;
  /** The rig has failed (the sails are down). */
  sailsDown?: boolean;
  awa: number;
  aws: number;
  water: number;
  /** Speed through the water (m/s): the wake and the foam at the bow. */
  stw?: number;
  /** Her damage, when she has any (marks, rig, rudder, water inside, sinkage and trim). */
  damage?: DamageLook;
  /** Her spinnaker, when she carries one (package B): the physics' state of it. */
  spin?: Omit<SpinnakerPose, 'aws'>;
}

interface Entry {
  root: THREE.Group;
  model: SquibModel;
  label: THREE.Sprite;
  ride: WaveRide;
  rideStarted: boolean;
  wake?: WakeTrail;
  foam?: HullFoam;
}

const RIDE_SCRATCH: WaveRide = { heave: 0, pitch: 0, roll: 0 };

export { GHOST_OPACITY } from './ghostLook';
const POSE = new THREE.Object3D();

/** A boat's hull pose in the world (position and orientation of her model) for the wake. */
function poseOf(e: Entry): THREE.Object3D {
  POSE.position.copy(e.root.position);
  POSE.quaternion.copy(e.model.group.quaternion);
  return POSE;
}

/** A boat of the fleet as drawn: id, label, hull colour, her club (src/sim/race/class1866.ts); a ghost is see-through. */
export interface FleetBoatLook {
  id: string;
  label: string;
  colour: number;
  ghost?: boolean;
  club?: string;
}

/**
 * The other boats of the fleet (AI Squibs): one procedural Squib each, tinted with the boat's colour, with a
 * sail-number label. Pure view: reads poses, never touches the simulation.
 */
export class FleetView {
  readonly group = new THREE.Group();
  private readonly boats = new Map<string, Entry>();
  /** The sea's wave uniforms (each boat's wake and foam lie on the same waves), and whether foam is drawn. */
  sea?: SeaUniforms;
  private wakeMap?: WakeMap;

  /** Draw the boats' wakes into the wake map (src/render/wakeMap.ts) instead of as ribbons; undefined: ribbons. */
  setWakeMap(map: WakeMap | undefined): void {
    if (map === this.wakeMap) return;
    for (const e of this.boats.values()) {
      if (!e.wake) continue;
      this.wakeMap?.remove(e.wake);
      map?.add(e.wake);
      e.wake.mesh.visible = !map;
    }
    this.wakeMap = map;
  }
  foamOn = true;
  private light = 1;

  constructor(private readonly params: BoatParams) {
    this.group.name = 'fleet';
  }

  setLight(light: number): void {
    this.light = light;
    for (const e of this.boats.values()) {
      e.wake?.setLight(light);
      e.foam?.setLight(light);
    }
  }

  /** (Re)build the boats shown: id, label and hull colour; a ghost (ghost racing) is drawn see-through, without wake. */
  setBoats(list: FleetBoatLook[]): void {
    for (const [id, e] of this.boats) {
      if (!list.some((b) => b.id === id)) {
        this.group.remove(e.root);
        disposeObject(e.root);
        if (e.wake) this.wakeMap?.remove(e.wake);
        for (const x of [e.wake?.mesh, e.foam?.mesh]) {
          if (!x) continue;
          this.group.remove(x);
          disposeObject(x);
        }
        this.boats.delete(id);
      }
    }
    for (const b of list) {
      if (this.boats.has(b.id)) continue;
      const root = new THREE.Group();
      root.name = `fleet-boat-${b.id}`;
      // Helms and crews of both builds across the fleet (picked from the boat's id; illustrative).
      const h = [...b.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
      // A Class of 1866 boat (src/sim/race/class1866.ts): her club's paint, its letters on her transom and its burgee.
      const club = raceClub(b.club);
      const model = new SquibModel(this.params, {
        helm: h % 3 === 0 ? 'female' : 'male',
        crew: h % 5 < 2 ? 'female' : 'male',
        ...(club ? { transom: club.short, paint: club.paint, burgee: clubBurgeeTexture(club.id) } : {}),
      });
      if (club) model.setHullPaint(club.paint);
      else model.setHullColour(b.colour);
      // Her spinnaker in her club's colours with white (or her own colour).
      const c = club ? club.paint.topsides : `#${b.colour.toString(16).padStart(6, '0')}`;
      model.setSpinnakerColours([c, '#f5f5f2', club ? club.paint.boot : c]);
      if (b.ghost) makeGhost(model.group);
      root.add(model.group);
      const label = makeLabel(b.label, b.ghost ? '#cfe8ff' : '#ffe9a8');
      label.position.set(0, 10.5, 0);
      root.add(label);
      this.group.add(root);
      const wake = this.sea && !b.ghost ? new WakeTrail(this.sea) : undefined;
      const foam = this.sea && !b.ghost ? new HullFoam(this.sea) : undefined;
      for (const x of [wake, foam]) {
        if (!x) continue;
        x.setLight(this.light);
        this.group.add(x.mesh);
      }
      if (wake && this.wakeMap) {
        this.wakeMap.add(wake);
        wake.mesh.visible = false;
      }
      this.boats.set(b.id, { root, model, label, ride: { heave: 0, pitch: 0, roll: 0 }, rideStarted: false, wake, foam });
    }
  }

  get count(): number {
    return this.boats.size;
  }

  update(
    prev: Map<string, FleetPose>,
    curr: Map<string, FleetPose>,
    alpha: number,
    time: number,
    frameDt: number,
    waterHeight: (x: number, z: number) => number,
    showLabels: boolean,
    /** The physics rolls the boats with the waves (their heel holds it): the drawing adds heave and pitch only. */
    wavesFelt = false,
  ): void {
    for (const [id, e] of this.boats) {
      const b = curr.get(id);
      const a = prev.get(id) ?? b;
      if (!a || !b) {
        e.root.visible = false;
        continue;
      }
      e.root.visible = true;
      const n = a.n + (b.n - a.n) * alpha;
      const ee = a.e + (b.e - a.e) * alpha;
      const [x, , z] = nedToThree(n, ee);
      const heading = lerpAngle(a.heading, b.heading, alpha);
      const heel = a.heel + (b.heel - a.heel) * alpha;
      // Each boat floats on the drawn sea as the user's does (frames.ts).
      easeRide(e.ride, rideWaves(waterHeight, x, z, heading, RIDE_SCRATCH), frameDt, !e.rideStarted);
      e.rideStarted = true;
      e.root.position.set(x, e.ride.heave - (b.damage?.sinkage ?? 0), z);
      orientBoat(e.model.group, heading, heel + (wavesFelt ? 0 : e.ride.roll), e.ride.pitch - (b.damage?.trim ?? 0));
      e.model.setDamage(b.damage, frameDt);
      const mainAngle = lerpAngle(a.boomMain, b.boomMain, alpha);
      const jibAngle = lerpAngle(a.boomJib, b.boomJib, alpha);
      e.model.update({
        main: { angle: mainAngle, luff: b.mainLuff, fill: sailFill(b.mainAwa, mainAngle) },
        jib: { angle: jibAngle, luff: b.jibLuff, fill: sailFill(b.jibAwa, jibAngle) },
        rudder: b.rudder,
        crewY: b.crewY,
        crewTo: b.crewTo,
        time,
        awa: b.awa,
        aws: b.aws,
        heel,
        water: b.water,
        sailsDown: b.sailsDown,
        spin: b.spin ? { ...b.spin, aws: b.aws } : undefined,
        dt: frameDt,
      });
      e.label.visible = showLabels;
      const stw = b.stw ?? 0;
      e.wake?.update(poseOf(e), stw, b.rudder, time);
      if (e.foam) {
        e.foam.mesh.visible = this.foamOn;
        if (this.foamOn) e.foam.update(x, z, heading, stw, heel);
      }
    }
  }
}
