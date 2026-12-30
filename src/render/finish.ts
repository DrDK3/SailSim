import * as THREE from 'three';

/**
 * How the picture is finished: the tone curve, the wet line at the water's edge, no mirror of the sky on a matt surface,
 * shade lit once by the sky's colour, paint that takes less of the sky than chrome, and a normal for a face seen edge on.
 * All are folded into the shaders every lit material already runs (three.js's own chunks, patched once before anything
 * is compiled), so they cost a few instructions a pixel and no pass of their own. Visual only.
 *
 * Brought back from Gull Britannia (src/gull/view/finish.ts at 3ee15b8, the same owner's game, MIT; docs/PORTED.md),
 * which had it from its own reviews of SailSim's scenery. SailSim: the period colour grade (a 1960s postcard) is left
 * out: this is today's river. The haze by distance (Gull Britannia's air.ts) is not here yet (docs/GRAPHICS_ROADMAP.md
 * §7.3).
 *
 * The tone curve. three.js's ACES filmic curve (the Hill fit of the RRT and ODT) has a deep toe: a surface at 1% of
 * white comes out at 3 of 255, so a slate roof in shade at dusk reads as black under a bright sky. This fit keeps ACES
 * from about a quarter of white upwards (within a level or two of 255, so a day looks as it did) and lifts the toe to a
 * gentler slope, as a colour negative's long toe holds detail in shadow: 1% of white is now 15 of 255, 2% is 25. It
 * replaces three.js's RRTAndODTFit, so ACESFilmicToneMapping means "ACES with a softer toe" in this page; the matrices
 * round it (ACES's handling of saturated colour) are kept. The water's own shader draws in the display's colours and is
 * not touched by it.
 */

/** The curve's constants: f(x) = x (A x + B) / (x (x + D) + E), on ACES's input (after its matrix and exposure / 0.6). */
export const TONE = { A: 1.00151, B: 0.20191, D: 0.49911, E: 0.45221 } as const;

/** The curve, in JavaScript (tests): ACES-like above a quarter of white, toe slope B / E ≈ 0.45 at black. */
export function toneCurve(x: number): number {
  return (x * (TONE.A * x + TONE.B)) / (x * (x + TONE.D) + TONE.E);
}

/** three.js's own RRTAndODTFit, for comparison (tests). */
export function acesFit(x: number): number {
  return (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081);
}

const f = (x: number) => x.toFixed(5);

/** GLSL: the curve, under three.js's name for the one it replaces. */
export const TONE_CURVE_GLSL = /* glsl */ `
vec3 RRTAndODTFit( vec3 v ) {
	// finish.ts: ACES's shoulder, a softer toe.
	v = max( v, 0.0 );
	return v * ( ${f(TONE.A)} * v + ${f(TONE.B)} ) / ( v * ( v + ${f(TONE.D)} ) + ${f(TONE.E)} );
}`;

/**
 * Today's grade (CustomToneMapping: the curve, then this). Gull Britannia grades its picture as a 1960s colour postcard
 * (src/gull/view/finish.ts GRADE): richer colour, a gentle contrast about the middle, deeper blues, warm light and cool
 * shade. SailSim keeps the first two, which are not of a period: colour a little richer than the curve leaves it, least
 * in the deepest shade and the brightest light, and a gentle S about the middle. The postcard's blues and tints are left
 * out. Brought in when the owner chose a brighter, cleaner town (30 Dec 2026). Display-linear RGB in and out, before the
 * sRGB encoding; the same on every preset.
 */
export const TODAY_GRADE = { saturation: 1.12, contrast: 0.08 } as const;

/** The grade, in JavaScript (tests): display-linear RGB in and out. */
export function todayGrade(rgb: readonly [number, number, number]): [number, number, number] {
  const ss = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const c = rgb.map((x) => Math.min(1, Math.max(0, x)));
  const l = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  const sat = 1 + (TODAY_GRADE.saturation - 1) * ss(0, 0.06, l) * (1 - ss(0.75, 1, l));
  return c.map((x) => {
    let p = Math.sqrt(Math.max(l + (x - l) * sat, 0));
    p += TODAY_GRADE.contrast * p * (1 - p) * (p - 0.5) * 4;
    return Math.min(1, Math.max(0, p * p));
  }) as [number, number, number];
}

/** GLSL: today's grade (Gull Britannia's periodGrade without the postcard's blues and tints). */
export const TODAY_GRADE_GLSL = /* glsl */ `
vec3 todayGrade( vec3 c ) {
	c = clamp( c, 0.0, 1.0 );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	float sat = 1.0 + ${f(TODAY_GRADE.saturation - 1)} * smoothstep( 0.0, 0.06, l ) * ( 1.0 - smoothstep( 0.75, 1.0, l ) );
	c = max( vec3( l ) + ( c - l ) * sat, 0.0 );
	vec3 p = sqrt( c );
	p += ${f(TODAY_GRADE.contrast)} * p * ( 1.0 - p ) * ( p - 0.5 ) * 4.0;
	return clamp( p * p, 0.0, 1.0 );
}`;

const CUSTOM_STUB = 'vec3 CustomToneMapping( vec3 color ) { return color; }';

/**
 * The wet line: everything at the water's edge (quay walls, slips, piles, the mud at low water) is darker and glossier in
 * a band from just below the surface to about 0.4 m above it, so the town sits in the water and not on it. The scene
 * draws the water's mean surface at y = 0 (the fixed scenery is lowered by the tide's height), so no uniform is needed:
 * the fragment's world height comes from the view position and the camera's. In three.js's standard material only. A
 * material with a wet band of its own (a hull: materialFx.ts addWetBand) defines NO_WETLINE.
 */
export const WETLINE_GLSL = /* glsl */ `
#ifndef NO_WETLINE
{
	// finish.ts: the wet line at the water's edge (y = 0 is the surface).
	// World = transpose(view rotation) × view position + camera: the second column of the view matrix gives height.
	float wetY = cameraPosition.y - dot( viewMatrix[ 1 ].xyz, vViewPosition );
	// Walls wet higher (the lap of the water) than a level surface (a slip, the mud, a road just above a spring tide),
	// which is wet only at the very edge.
	float wetTop = 0.42;
	float wetGloss = 0.35;
	#ifndef FLAT_SHADED
	float wetLevel = smoothstep( 0.6, 0.9, abs( dot( viewMatrix[ 1 ].xyz, normalize( vNormal ) ) ) );
	wetTop = mix( 0.42, 0.12, wetLevel );
	// Without the cascades (Low) a level surface's mirror is the whole sky and all its blue (PAINT_MIRROR is the
	// cascades' alone), and a slip's foot at the tide was a stripe of bright blue: there a level surface's band is
	// darker and only a little glossier; a wall's is as it was.
	#ifndef USE_CSM
	wetGloss = mix( 0.35, ${f(0.72)}, wetLevel );
	#endif
	#endif
	float wet = smoothstep( wetTop, 0.04, wetY ) * smoothstep( -0.6, -0.05, wetY );
	diffuseColor.rgb *= 1.0 - 0.32 * wet;
	roughnessFactor = mix( roughnessFactor, min( roughnessFactor, wetGloss ), wet );
}
#endif`;

/**
 * No mirror of the sky on a matt surface. three.js gives every standard material a reflection of the environment, and
 * its fit leaves even the roughest surface a good share of the sky's brightness at a glancing angle: seen from above,
 * dark slate, tarred timber and tarmac all come out the pale colour of the sky, and a hillside of slate roofs over
 * rendered walls reads as one mass of pale boxes. The mirror now fades with roughness: whole at MATT.gloss and under
 * (glass, the wet line, paint, varnish, chrome), none at MATT.matt and over (slate, render, rubble, timber, the
 * ground). The sky still lights the surface (the diffuse term), and the sun's own glint is direct light and stays.
 */
export const MATT = { gloss: 0.55, matt: 0.85 } as const;

/** How much of the sky's mirror a surface of this roughness keeps (1 = all, 0 = none): the shader's rule, for tests. */
export function skyMirror(roughness: number): number {
  const t = Math.min(1, Math.max(0, (roughness - MATT.gloss) / (MATT.matt - MATT.gloss)));
  return 1 - t * t * (3 - 2 * t);
}

/** GLSL: appended to three.js's `lights_fragment_end` (standard materials only: the others have no roughness). */
export const MATT_GLSL = /* glsl */ `
#ifdef STANDARD
	// finish.ts: no mirror of the sky on a matt surface.
	reflectedLight.indirectSpecular *= 1.0 - smoothstep( ${f(MATT.gloss)}, ${f(MATT.matt)}, material.roughness );
#endif`;

/**
 * Shade is lit twice by the sky. The hemisphere light (scene.ts) is the sky's light and the ground's bounce, pale blue
 * above and darker below; the environment's diffuse light (three.js's irradiance from `scene.environment`, the PMREM of
 * the sky) is the sky's light again, as saturated as the sky is drawn. Together the shaded side of a street came out the
 * blue of the sky. The environment keeps its brightness on a surface but only SHADE.skyTint of its colour, so shade
 * takes its tint from the hemisphere light alone. Its mirror (the specular part) keeps the sky's own colour: glass shows
 * a blue sky.
 */
export const SHADE = { skyTint: 0.3 } as const;

/** What the environment's diffuse light becomes for a sky colour (linear RGB): the shader's rule, for tests. */
export function shadeIrradiance(rgb: readonly [number, number, number]): [number, number, number] {
  const y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return rgb.map((c) => y + (c - y) * SHADE.skyTint) as [number, number, number];
}

/** GLSL: put before three.js's indirect specular in `lights_fragment_end` (standard materials only). */
export const SHADE_GLSL = /* glsl */ `
#ifdef STANDARD
	// finish.ts: the sky lights shade once in colour (the hemisphere light), here only in brightness.
	iblIrradiance = mix( vec3( dot( iblIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), iblIrradiance, ${f(SHADE.skyTint)} );
#endif
`;

/**
 * Paint is not a sheet of sky. A satin coat took the mirrored sky as a wash of pale blue: black cars were navy, maroon
 * ones purple, a varnished hatch mauve. What is neither metal nor clear (no metalness, rougher than `clear`) keeps
 * `share` of the sky's brightness in its mirror and `tint` of its colour, whole by `satin`. Chrome, bare metal and glass
 * keep it all, and the sun's own glint is untouched. Under the cascades only (Medium and up).
 */
export const PAINT_MIRROR = { clear: 0.2, satin: 0.45, share: 0.75, tint: 0.35 } as const;

/** GLSL: put before three.js's indirect specular in `lights_fragment_end`, after it has read the sky (`radiance`). */
export const PAINT_MIRROR_GLSL = /* glsl */ `
#if defined( STANDARD ) && defined( USE_ENVMAP ) && defined( USE_CSM )
{
	// finish.ts: paint takes less of the sky, and less of its blue, than chrome and glass do.
	float mirrorPaint = ( 1.0 - material.metalness ) * smoothstep( ${f(PAINT_MIRROR.clear)}, ${f(PAINT_MIRROR.satin)}, material.roughness );
	vec3 mirrorSatin = ${f(PAINT_MIRROR.share)} * mix( vec3( dot( radiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), radiance, ${f(PAINT_MIRROR.tint)} );
	radiance = mix( radiance, mirrorSatin, mirrorPaint );
}
#endif
`;

/** three.js's line for a flat-shaded face's normal (`normal_fragment_begin`), which the rule below takes the place of. */
export const FLAT_NORMAL_THREE = 'vec3 normal = normalize( cross( fdx, fdy ) );';
/**
 * GLSL: a flat-shaded face's normal. It is the cross of its position's two slopes across the screen, and a face seen
 * edge on, or one smaller than a pixel, has slopes along one line: the cross is nothing, three.js's `normalize` of
 * nothing is not a number, and nor is any light on the face (a far rock gave one such pixel to the water's mirror,
 * which spread it as a black block). Such a face is given the normal that looks at the eye.
 */
export const FLAT_NORMAL_GLSL = /* glsl */ `
	// finish.ts: a face seen edge on has no normal by its slopes: it looks at the eye.
	vec3 flatN = cross( fdx, fdy );
	float flatL = dot( flatN, flatN );
	vec3 normal = flatL > 0.0 ? flatN * inversesqrt( flatL ) : vec3( 0.0, 0.0, 1.0 );
`;

/** The shader's rule for a flat face's normal from its two slopes (view space), for tests. */
export function flatNormal(fdx: readonly [number, number, number], fdy: readonly [number, number, number]): [number, number, number] {
  const n = [fdx[1] * fdy[2] - fdx[2] * fdy[1], fdx[2] * fdy[0] - fdx[0] * fdy[2], fdx[0] * fdy[1] - fdx[1] * fdy[0]] as const;
  const l = n[0] * n[0] + n[1] * n[1] + n[2] * n[2];
  if (!(l > 0)) return [0, 0, 1];
  const k = 1 / Math.sqrt(l);
  return [n[0] * k, n[1] * k, n[2] * k];
}

let installed = false;

/** Patch three.js's shader chunks (once, before anything is compiled). Throws if three.js's chunks have changed. */
export function installFinish(): void {
  if (installed) return;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  const tm = C.tonemapping_pars_fragment!;
  const fit = /vec3 RRTAndODTFit\( vec3 v \) \{[\s\S]*?\n\}/;
  if (!fit.test(tm) || !tm.includes(CUSTOM_STUB)) throw new Error('finish.ts: three.js tone mapping chunk changed');
  const end = C.lights_fragment_end!;
  const spec = '#if defined( RE_IndirectSpecular )';
  if (!end.includes('RE_IndirectSpecular(') || !end.includes(spec)) throw new Error('finish.ts: three.js lights_fragment_end chunk changed');
  const flat = C.normal_fragment_begin!;
  if (!flat.includes(FLAT_NORMAL_THREE)) throw new Error('finish.ts: three.js normal_fragment_begin chunk changed');
  installed = true;
  C.tonemapping_pars_fragment = tm
    .replace(fit, TONE_CURVE_GLSL.trim())
    .replace(CUSTOM_STUB, `${TODAY_GRADE_GLSL}\nvec3 CustomToneMapping( vec3 color ) { return todayGrade( ACESFilmicToneMapping( color ) ); }`);
  C.roughnessmap_fragment = `${C.roughnessmap_fragment}\n${WETLINE_GLSL}`;
  C.lights_fragment_end = `${end.replace(spec, `${SHADE_GLSL}\n${PAINT_MIRROR_GLSL}\n${spec}`)}\n${MATT_GLSL}`;
  C.normal_fragment_begin = flat.replace(FLAT_NORMAL_THREE, FLAT_NORMAL_GLSL.trim());
}
