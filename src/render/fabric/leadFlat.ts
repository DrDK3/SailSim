/**
 * Gull Britannia: (leads) a flat roof from two metres off, which is how the files open and how a gull lands: sheet lead as a
 * plumber lays it, and what is left on any roof by gulls. GLSL functions with their own names, shared by the town's roofs
 * (roofs.ts, in the facade's program) and by the landmarks' kit (landmarks67/surfaces.ts: Dartmouth station's flat, the
 * bank's). Drawing only: no vertex, no texture, no uniform of its own.
 *
 * The relief is in metres and goes to the normal as a true slope (flatRelief), so a roll has a lit side and a shaded one by
 * where the sun is, and none under cloud. Every mark is a share of the pixel it covers and is gone, to its mean, before it is
 * a pixel or two wide: about 8 m off for a drip's shade and a dropping, 20 m for a roll.
 *
 * Sizes: bays between wood-cored rolls of 0.6 to 0.7 m and drips every 2 to 2.5 m are the plumber's rule for flats of sheet
 * lead (docs/1967/fabric.md, "Roofs"); what a sheet has weathered to is an estimate.
 */
export const LEAD_FLAT = { bay: 0.66, drip: 2.35, roll: 0.045, step: 0.045, upstand: 0.14 } as const;

const f = (x: number): string => x.toFixed(4);

/** GLSL: `hash(vec2)` and `noise(vec2)` are the program's own (0 to 1). */
export const leadFlatGlsl = (hash: string, noise: string): string => /* glsl */ `
        // The share of a pixel of width w that a band from a to b covers.
        float flLine(float x, float a, float b, float w) { return clamp((x - a) / w + 0.5, 0.0, 1.0) - clamp((x - b) / w + 0.5, 0.0, 1.0); }
        // What a gull leaves: x its white, y the dark in the middle of it. like: how many of the squares of 0.55 m have one.
        vec2 flDropped(vec2 p, vec2 fw, float seed, float like) {
          vec2 g = p / 0.55;
          vec2 c = floor(g);
          float r1 = ${hash}(c + seed + 3.0);
          float r2 = ${hash}(c + seed + 19.0);
          if (r1 > like) return vec2(0.0);
          vec2 o = (fract(g) - vec2(0.3 + 0.4 * r2, 0.3 + 0.4 * fract(r1 * 77.0))) * 0.55;
          float w = 0.6 * max(fw.x, fw.y) + 0.002;
          float k = 1.0 - smoothstep(0.012, 0.04, w);
          float big = 0.016 + 0.032 * fract(r2 * 37.0);
          float d = length(o * vec2(1.0, 0.75 + 0.5 * fract(r2 * 91.0)));
          float ragged = 0.55 + 0.9 * ${noise}(o * 60.0 + r2 * 50.0);
          // (A splash or two flung out from it.)
          float fleck = step(0.72, ${noise}(o * 95.0 + 7.0)) * smoothstep(2.4 * big, 1.3 * big, d) * k * step(0.5, fract(r2 * 7.7));
          return k * vec2(max(1.0 - smoothstep(big * ragged - w, big * ragged + w, d), 0.7 * fleck), (1.0 - smoothstep(0.3 * big - w, 0.3 * big + w, d)));
        }
        // Sheet lead on a flat. p: metres along (across the fall) and up the fall, from its corner; size: the flat's; fw: the
        // pixel (m); a, b, c: the tile by the flat's own metres, at 5 m, in runs and broad. h: the soft relief (m); tilt: the slope of
        // the rolls and drips along p, worked and not differenced (a difference between pixels drew them as rows of teeth).
        vec3 leadFlat(vec2 p, vec2 size, vec2 fw, float seed, vec4 a, vec4 b, vec4 c, out float h, out vec2 tilt) {
          float w = max(fw.x, fw.y);
          float fine = 1.0 - smoothstep(0.012, 0.045, w);
          float edge = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
          float bay = size.x / max(1.0, floor(size.x / ${f(LEAD_FLAT.bay)} + 0.5));
          float q = p.x / bay;
          float id = floor(q);
          float r = (q - floor(q + 0.5)) * bay; // from the nearest roll's middle, a side each
          float fall = size.y / max(1.0, floor(size.y / ${f(LEAD_FLAT.drip)} + 0.5));
          float s = p.y / fall;
          float row = floor(s);
          float up = (s - row) * fall;     // over the drip below
          float dn = fall - up;            // under the drip above
          float one = ${hash}(vec2(id, row) + seed);
          float two = fract(one * 17.3);
          vec2 t2 = clamp(vec2((abs(r) - 0.006) / 0.032, up / 0.03), 0.0, 1.0);
          t2 = 6.0 * t2 * (1.0 - t2);
          tilt = vec2(-sign(r) * ${f(LEAD_FLAT.roll / 0.032)} * t2.x * (1.0 - smoothstep(0.012, 0.04, fw.x)), ${f(LEAD_FLAT.step / 0.03)} * t2.y * (1.0 - smoothstep(0.01, 0.03, fw.y))) * step(${f(LEAD_FLAT.upstand)}, edge);
          // Dressed by hand and lifted by sixty summers: it has never been quite flat.
          h = 0.004 * a.g;
          // The sheet: dull grey, a white bloom in clouds, the brown skin of soot where nobody treads; no two laid the same year.
          vec3 col = mix(vec3(0.118, 0.123, 0.13), vec3(0.158, 0.164, 0.17), one);
          col *= 0.8 + 0.3 * c.r + 0.16 * a.r;
          col = mix(col, vec3(0.225, 0.229, 0.226), 0.5 * smoothstep(0.5, 0.86, 0.55 * a.g + 0.3 * c.g + 0.22 * two));
          col = mix(col, vec3(0.074, 0.069, 0.06), 0.5 * smoothstep(0.42, 0.9, 0.55 * a.r + 0.45 * c.b));
          // Water off each drip, and off each roll's end: white salts down the sheet below, dark dirt between.
          float st = ${noise}(vec2(p.x * 13.0, row * 7.0 + seed));
          float reach = 0.15 + 1.2 * ${noise}(vec2(p.x * 2.6 + 9.0, row + seed));
          float ran = smoothstep(reach, 0.0, dn) * (1.0 - step(size.y - 0.01, p.y + dn) * 0.7) * (1.0 - smoothstep(0.03, 0.09, fw.x));
          col = mix(col, vec3(0.27, 0.272, 0.264), 0.5 * ran * smoothstep(0.5, 0.8, st));
          col *= 1.0 - 0.34 * ran * smoothstep(0.5, 0.2, st);
          // Where a puddle has dried back: tide marks, one inside another, and silt.
          float pool = 0.62 * ${noise}(p * 0.55 + seed * 0.7) + 0.38 * a.g;
          float wp = 0.7 * w + 1e-4;
          float ring = flLine(pool, 0.585, 0.593, wp) + 0.6 * flLine(pool, 0.622, 0.627, wp) + 0.8 * flLine(pool, 0.668, 0.678, wp);
          col = mix(col, vec3(0.24, 0.236, 0.215), 0.26 * ring * fine);
          col = mix(col, vec3(0.092, 0.088, 0.07), 0.3 * smoothstep(0.6, 0.76, pool));
          // The rolls: dirt lies along either foot, the splash lap's edge a hand's breadth out on one side; feet keep the top bright.
          float seen = 1.0 - smoothstep(0.02, 0.06, fw.x);
          col *= 1.0 - 0.42 * (flLine(r, 0.034, 0.058, fw.x) + flLine(r, -0.056, -0.034, fw.x)) * (0.6 + 0.6 * b.r);
          col = mix(col, col * 1.22 + 0.012, 0.7 * flLine(r, -0.022, 0.022, fw.x));
          col *= 1.0 - 0.4 * flLine(r + 0.006 * ${noise}(vec2(p.y * 5.0, id)), 0.104, 0.109, fw.x) * seen;
          // The drip: its lip catches the light, and it throws a line of shade on the sheet below.
          col = mix(col, col * 1.25 + 0.01, 0.6 * flLine(up, 0.004, 0.04, fw.y));
          col *= 1.0 - 0.6 * (flLine(dn, -0.001, 0.012, fw.y) + flLine(up, -0.001, 0.004, fw.y));
          // Scores and scuffs: the tools that dressed it, and what has been dragged over it.
          float sc = ${noise}(vec2(dot(p, vec2(0.83, 0.55)) * 3.1, dot(p, vec2(-0.55, 0.83)) * 120.0));
          col *= 1.0 + 0.16 * (smoothstep(0.76, 0.93, sc) - 0.3 * smoothstep(0.24, 0.07, sc)) * smoothstep(0.35, 0.7, a.a) * fine;
          // Grit, washed to the foot of the fall; silt there, and green with it.
          col *= 0.93 + 0.14 * mix(0.5, ${hash}(floor(p / 0.011)), 1.0 - smoothstep(0.005, 0.011, w));
          float silt = smoothstep(0.55 * (0.3 + ${noise}(vec2(p.x * 1.9, seed))), 0.0, p.y - ${f(LEAD_FLAT.upstand)}) + 0.55 * smoothstep(0.3 * (0.2 + b.g), 0.0, edge - ${f(LEAD_FLAT.upstand)});
          col = mix(col, mix(vec3(0.075, 0.068, 0.05), vec3(0.07, 0.084, 0.032), smoothstep(0.4, 0.7, a.g)), 0.5 * min(silt, 1.0));
          // Turned up at the edges under a cover flashing, in lengths lapped at the end.
          float along = edge < min(p.x, size.x - p.x) - 1e-4 ? p.x : p.y;
          float upst = flLine(edge, -1.0, ${f(LEAD_FLAT.upstand)}, w);
          float lap = flLine(fract(along / 1.55 + 0.3 * seed), 0.0, 0.007, max(w / 1.55, 1e-4)) * seen;
          vec3 cover = vec3(0.17, 0.176, 0.182) * (0.78 + 0.3 * ${hash}(vec2(floor(along / 1.55 + 0.3 * seed), seed)) + 0.22 * a.b) * (1.0 - 0.55 * lap);
          col = mix(col, cover, upst);
          col *= 1.0 - 0.5 * flLine(edge, ${f(LEAD_FLAT.upstand)}, ${f(LEAD_FLAT.upstand + 0.022)}, w);
          vec2 gull = flDropped(p, fw, seed, 0.1 + 0.22 * smoothstep(1.3, 0.3, edge));
          col = mix(col, vec3(0.5, 0.5, 0.47), 0.8 * gull.x);
          return mix(col, vec3(0.085, 0.08, 0.055), 0.75 * gull.y);
        }`;

/** GLSL: tilts the normal by a relief of \`h\` metres as it is, not by the pixel's (bump.ts bumpTilt gives a slope a pixel). */
export const flatRelief = (h: string, k: string): string => /* glsl */ `vec2(dFdx(${h}) / max(length(dFdx(vViewPosition)), 1e-5), dFdy(${h}) / max(length(dFdy(vViewPosition)), 1e-5)) * (${k})`;
