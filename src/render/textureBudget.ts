import * as THREE from 'three';

/**
 * Textures at lower resolution on Low (graphics tranche 4). The scenery's textures are drawn in the browser (signs,
 * lettering, planking, liveries): on the lowest scenery detail, for phones, those larger than `max` pixels on a side
 * are drawn again at that size, a quarter of the memory or less for each (with its mipmaps). The player's boat is
 * not part of the scenery and keeps its own. Measured on Low: 48.9 MB of textures before, 31.9 MB after, most of the
 * saving the vessels' names, each drawn 1024 pixels wide (docs/GRAPHICS_ROADMAP.md §4.4).
 */
export function shrinkCanvasTextures(roots: readonly THREE.Object3D[], max = 512): { textures: number; savedBytes: number } {
  const out = { textures: 0, savedBytes: 0 };
  if (typeof document === 'undefined') return out;
  const seen = new Set<THREE.Texture>();
  for (const root of roots) {
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        for (const v of Object.values(mat)) {
          const t = v as THREE.Texture | null;
          if (!t || !t.isTexture || seen.has(t)) continue;
          seen.add(t);
          const img = t.image as HTMLCanvasElement | undefined;
          if (!img || typeof HTMLCanvasElement === 'undefined' || !(img instanceof HTMLCanvasElement)) continue;
          if (img.width <= max && img.height <= max) continue;
          const k = max / Math.max(img.width, img.height);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          const g = c.getContext('2d');
          if (!g) continue;
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, c.width, c.height);
          out.savedBytes += Math.round((img.width * img.height - c.width * c.height) * 4 * (4 / 3));
          t.image = c;
          t.needsUpdate = true;
          out.textures++;
        }
      }
    });
  }
  return out;
}
