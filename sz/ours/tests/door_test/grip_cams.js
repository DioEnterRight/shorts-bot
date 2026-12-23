// The fixed cameras of the class40 climb (?cam=side | back | high), for the grip crops from three more angles. Not part of the film itself: its moving camera is in film.js,
// so a better grip view does not change the film (director.door_film_sha); the crops have their own hash (director.hands_sha).
// Each camera: [until, x, y, z, look x, y, z, fov] in the model's frame. While he turns the door handle his head is between it and every camera that sees the rails well,
// so for that moment each camera stands where the hand shows: above the gap between his head and the door, from three sides.
const TURN = [2.0, 2.6];
const wide = { side: [9.6, 2.0, 4.2, 6.6, 1.95, 1.1, 40], back: [6.6, 2.3, 5.2, 6.6, 2.0, 1.2, 40], high: [5.0, 4.4, 4.3, 6.6, 1.9, 1.1, 40] };
const turn = { side: [6.4, 4.0, 1.75, 6.88, 2.0, 1.2, 34], back: [6.2, 4.2, 1.55, 6.85, 2.0, 1.2, 40], high: [6.75, 4.3, 1.5, 6.88, 2.0, 1.25, 36] };
export const GRIP_CUTS = TURN;
export const gripCam = (name, t) => { const c = (t >= TURN[0] && t < TURN[1] ? turn : wide)[name]; return [c[0] + t * .01, ...c.slice(1)]; };
