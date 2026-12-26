// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes_ep.js: the golden-spike cast, copies of pack defs (no new drawing code in figure.js).
//   BOSS  = copy of TYCOON (cast/costumes.js): black top hat instead of the grey one; trait: a short grey-brown chin beard under the mouth (the waxed moustache stays; the face stays free).
//   RIVAL = copy of TYCOON: brown-grey top hat, otherwise the pack tycoon (the other railroad's man, crowd-level acting).
// The aide (gent_flatcap), the operator (cashier, green eyeshade), the engineers (driver_quiet, fireman_rival) and the crowd come from cast/costumes_civil.js as they are.
import { TYCOON } from './costumes.js';

export const BOSS = {
  ...TYCOON, name: 'boss',
  hat: { ...TYCOON.hat, col: '#2b2b33', colD: '#141419', colL: '#62626e' },
  face(c, E) {
    TYCOON.face.call(this, c, E);
    c.save(); c.beginPath();
    c.moveTo(-.64, -.5); c.quadraticCurveTo(-.6, -.98, 0, -1.02); c.quadraticCurveTo(.6, -.98, .64, -.5);
    c.quadraticCurveTo(.34, -.74, 0, -.8); c.quadraticCurveTo(-.34, -.74, -.64, -.5); c.closePath();
    c.fillStyle = '#7d6c5a'; c.fill(); c.lineWidth = .045; c.strokeStyle = '#1c1b22'; c.stroke();
    c.beginPath(); for (const x of [-.32, -.12, .1, .3]) { c.moveTo(x, -.84); c.lineTo(x * 1.1, -.97); } c.lineWidth = .02; c.strokeStyle = 'rgba(40,30,25,.45)'; c.stroke(); c.restore();
  },
};
export const RIVAL = { ...TYCOON, name: 'rival', hat: { ...TYCOON.hat, col: '#8c7b66', colD: '#5b4d3f', colL: '#bba88f' } };
