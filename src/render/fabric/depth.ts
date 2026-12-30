/**
 * Gull Britannia: (houses) depth in a painted wall, for no triangles (the owner, 25 Dec 2026). The facade shader works in the
 * wall's own frame: `vO` is how far the look moves along and up the wall for each metre it goes into it, `sO` the same for
 * the way to the sun. A thing set back `d` metres behind the wall's face is therefore drawn where the look meets its plane
 * (its place less vO·d), one standing out `p` metres at its place plus vO·p; and a point is in the sun when the way to the
 * sun (sO) leaves the opening, or clears the sill, without meeting its edge.
 *
 * Shade is not painted into the colour: `facSun` is the share of the sun's direct light that reaches the pixel, and takes it
 * off the direct light alone (after `lights_fragment_begin`), so an opening in a wall that is in shade already has no second
 * shadow in it. `facGloss` is how much of the pixel is window glass: smooth where the preset has the sky's mirror (Balanced
 * and Ultra), so that it takes the sky and the sun's glint; on Smooth (FAB_LOW) the sky is painted in the glass as before and
 * the look's shift is left out, and the shadows, which are most of the gain, stay.
 */

/** How far things stand in or out of the wall's face (m). */
export const DEPTH = {
  /** A sash behind the face: from, and as much more by the house's number. */
  sash: 0.1,
  sashMore: 0.05,
  door: 0.15,
  sill: 0.07,
  hood: 0.34,
  /** The eaves' boards and gutter over the face, for their shade alone. */
  eaves: 0.24,
  verge: 0.12,
  shopGlass: 0.07,
  shopCornice: 0.24,
  shopDoorway: 0.7,
  /** The goods behind a shop's glass, and a curtain behind a sash. */
  goods: 0.4,
  /** The shop's own back wall, seen between the goods. */
  shop: 1.6,
  curtain: 0.09,
} as const;

/** GLSL: the globals the colour's stage leaves for the light's. */
export const DEPTH_PARS_GLSL = /* glsl */ `
        float facSun = 1.0;
        float facGloss = 0.0;
        // Gull Britannia: (patina) the surface's own roughness, what its panes mirror (light, added as it is), and the tile (facade.ts).
        float facRough = 0.92;
        vec3 facPane = vec3(0.0);
        vec4 ptA = vec4(0.5);
        // Inside a box, its edges smoothed over w and h.
        float inBox(vec2 p, vec2 a, vec2 b, vec2 w) { return aaBox(p.x, a.x, b.x, w.x) * aaBox(p.y, a.y, b.y, w.y); }`;

/** GLSL: the wall's frame, the look and the sun in it (in the wall's block, before the openings). */
export const FRAME_GLSL = /* glsl */ `
          vec3 wN = normalize(vBNormal);
          vec3 wT = vec3(wN.z, 0.0, -wN.x);
          vec3 lookW = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
#if NUM_DIR_LIGHTS > 0
          vec3 sunW = inverseTransformDirection(directionalLights[0].direction, viewMatrix);
#else
          vec3 sunW = vec3(0.0, 1.0, 0.0);
#endif
          float sunN = dot(sunW, wN);
          vec2 sO = clamp(vec2(dot(sunW, wT), sunW.y) / max(sunN, 0.06), -12.0, 12.0);
#ifndef FAB_LOW
          float lookN = dot(lookW, wN);
          vec2 vO = clamp(vec2(dot(lookW, wT), lookW.y) / max(lookN, 0.08), -7.0, 7.0);
#endif`;

/** GLSL: after `lights_fragment_begin`: the sun's own light, where it reaches. */
export const SUN_GLSL = /* glsl */ `
	reflectedLight.directDiffuse *= facSun;
	reflectedLight.directSpecular *= facSun;`;

/**
 * GLSL: after `lights_fragment_end`. Gull Britannia: (patina) a pane's image is worked out by the angle it is seen at (patina.ts
 * paneLight: the sky, the houses over the way, the river), on every preset alike, so the sky's blurred picture is not added to it.
 */
export const MIRROR_GLSL = /* glsl */ `
	reflectedLight.indirectSpecular *= 1.0 - facGloss;`;
