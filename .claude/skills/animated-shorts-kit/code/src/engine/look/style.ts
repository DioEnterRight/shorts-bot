// ENGINE look style switch, read from the video's look.ts (optional export `STYLE`):
//   'kit'  (default) = the original look: inked world edges, flat 3-step toon ramp on every model.
//   'reel' = the 2026-12 reference reels (references/14_REEL_LOOK.md): NO ink on the world (only the drawn characters keep
//            their brush lines), smooth PBR-lite shading on the Blender library models (roughness + soft metal kept),
//            emissive glows into bloom. Old videos keep 'kit' because they never export STYLE.
import * as LOOK from '@story/look';

export type Style = 'kit' | 'reel';
export const STYLE: Style = (LOOK as Record<string, unknown>).STYLE === 'reel' ? 'reel' : 'kit';
