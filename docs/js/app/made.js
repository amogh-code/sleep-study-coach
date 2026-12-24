/**
 * The live part of "How it's made": the page runs one whole night of the real
 * network on the visitor's own machine and reports what it cost. The work is
 * done in slices between frames, and only the time inside the slices is
 * counted, so the number is the computing cost and not the waiting.
 */
import { DreamNet, UNITS, fromMask, nightSchedule } from "../engine/dream.js";
import { loadDoodles } from "./doodles.js";
import { reducedMotion } from "./motion.js";
function set(id, text) {
    const el = document.getElementById(id);
    if (el)
        el.textContent = text;
}
async function bench() {
    const all = await loadDoodles();
    const seen = new Set();
    const chosen = [];
    for (const d of all) {
        if (seen.has(d.word))
            continue;
        seen.add(d.word);
        chosen.push(d);
        if (chosen.length === 6)
            break;
    }
    const net = new DreamNet(23);
    for (const d of chosen)
        net.learn(fromMask(d.cells));
    const beats = nightSchedule(chosen.length, 6, chosen.length, 26);
    set("bench-conn", ((UNITS * (UNITS - 1)) / 2).toLocaleString("en"));
    set("bench-beats", beats.length.toLocaleString("en"));
    let spent = 0;
    let done = 0;
    const slice = reducedMotion() ? 24 : 1;
    const step = () => {
        const t0 = performance.now();
        let n = 0;
        while (done < beats.length && n < slice) {
            const beat = beats[done];
            if (beat.phase === "deep")
                net.deepBeat(beat.index);
            else
                net.remBeat();
            done++;
            n++;
        }
        spent += performance.now() - t0;
        set("bench-ms", Math.round(spent).toLocaleString("en"));
        if (done < beats.length) {
            requestAnimationFrame(step);
            return;
        }
        let total = 0;
        for (let i = 0; i < chosen.length; i++)
            total += net.recall(i).score;
        set("bench-score", String(Math.round((total / chosen.length) * 100)));
    };
    requestAnimationFrame(step);
}
bench().catch(() => {
    set("bench-ms", "—");
    set("bench-score", "—");
    const out = document.getElementById("bench-out");
    if (out)
        out.setAttribute("data-failed", "1");
});
