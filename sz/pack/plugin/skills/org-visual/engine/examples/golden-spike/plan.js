// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// plan.js: the golden-spike stage plan shared by film.js and the framing check (tools-free: plain numbers, no three.js).
// P = stage positions (world metres; track along X, spike at x = 0, camera side +Z). keys(T, T1, DUR) = camera keys [t, x, y, z, tx, ty, tz, fov] on word times.
export const P = {
  spike: [0, .33, .86], hit: [-.25, .35, .7525],
  aide0: [-.55, 0, 2.15], aide1: [1.3, 0, 1.45],
  boss0: [-4.6, 0, 1.6], boss1: [-2.4, 0, 1.3], boss2: [-1.05, 0, 1.36],
  op: [1.95, 0, 2.9], table: [1.4, 2.9],
  rival: [1.6, 0, -2.4], engL: [-.62, 0, -1.6], engR: [.62, 0, -1.6],
  cpPilot: -.95, upPilot: .95,
};
export function keys(T, T1, DUR) {
  return [
    [0,           -4.0, 1.32, 5.15,  -.45, 1.30, 2.0,  46],   // K0 frame 0: aide medium with the wired hammer, spike low, the UP engine behind
    [1.0,         -3.35, 1.30, 4.4,  -.42, 1.28, 1.95, 44],   // K1 fast push-in lands (growth ≥ 1.15)
    [T(9),        -7.2, 5.6, 3.3,    1.1, 0.5, -0.45,  50],   // K2 "whole": up and back on the diagonal: both engines nose to nose along the track, crowd, pole line
    [T(17),         0.2, 1.05, 3.7,   0.0, .55, 0.86,   44],   // K3 "spike": fly down to the golden spike (from the front right, the aide out of the way)
    [T(19) + .35,  0.4, 1.20, 6.0,   -1.6, 1.0, 1.7,  45],   // K4 "handed": boss and aide, full figures
    [T(32),        1.3, 1.00, 5.6,   -.55, .80, 1.25,  46],   // K5 "swings": low, the boss in profile, spike above the caption band
    [T(39) + .05,  1.6, .95, 5.35,   -.45, .55, 1.2,   47],   // K6 "misses": near hold with drift
    [T(44),        2.4, 1.60, 8.6,    .55, 1.0, 2.0,    48],   // K7 "taps": operator and key right, spike centre, boss left
    [T(52),        3.0, 1.90, 8.4,    .2, 1.15, 1.2,   46],   // K8 "cheers": the crowd, both engines, the pole line
    [DUR,          2.2, 1.45, 7.0,   -.55, .92, 1.35,  40],   // K9 end: push in, boss with the hammer raised next to the untouched spike (≥ 1/4 of the frame height)
  ];
}
