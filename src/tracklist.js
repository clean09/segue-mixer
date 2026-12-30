import { LOOPS, STYLES } from "./plan.js";

export const clock = (s) => { const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(t % 60).padStart(2, "0"); };
export const describe = (p) => (p ? `${p.beat ? p.bars + " bars" : p.D.toFixed(0) + " s"}, ${STYLES[p.style].toLowerCase()}${p.loop !== "none" ? ", " + LOOPS[p.loop].name.toLowerCase() : ""}` : "no transition, songs follow each other");

const ms = (x) => Math.round(x * 1000) / 1000;
/** The plan for scripts. transitions[i] leads from songs[i] to songs[i + 1], null: they just follow each other. */
export const planData = (songs, lay) => ({
  songs: lay.voices.map((v, i) => ({ name: songs[i].name, bpm: ms(songs[i].a.bpm), key: songs[i].a.cam.label, start: ms(v.start) })),
  transitions: lay.voices.slice(0, -1).map(({ out: p }) => p && {
    style: STYLES[p.style].toLowerCase(), length: ms(p.D), bars: p.beat ? p.bars : null, loop: p.loop === "none" ? null : LOOPS[p.loop].name.toLowerCase(), reasons: p.why,
  }),
});

/** Plain-text track list with start times. */
export const tracklist = (names, lay) => lay.voices.map((v, i) => `${clock(v.start)}  ${names[i]}${v.out || i < names.length - 1 ? `\n      ${describe(v.out)}` : ""}`).join("\n") + "\n";
