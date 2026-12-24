/**
 * The live part of "How it's made": the page runs one whole night of the real
 * network on the visitor's own machine and reports what it cost. The work
 * happens in a worker, so the page stays smooth while it runs, and the time
 * reported is the time actually spent computing.
 */
import { UNITS } from "../engine/dream.js";
import { loadDoodles } from "./doodles.js";
import { runNight } from "./nightrun.js";
function set(id, text) {
    const el = document.getElementById(id);
    if (el)
        el.textContent = text;
}
set("bench-conn", ((UNITS * (UNITS - 1)) / 2).toLocaleString("en"));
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
    runNight({
        cells: chosen.map((d) => d.cells),
        seed: 23,
        every: 16,
        onSnapshot: (s) => {
            set("bench-beats", s.beats.toLocaleString("en"));
            set("bench-ms", Math.round(s.ms).toLocaleString("en"));
            if (s.done)
                set("bench-score", String(Math.round(s.score * 100)));
        },
        onError: () => fail(),
    });
}
function fail() {
    for (const id of ["bench-ms", "bench-beats", "bench-score"])
        set(id, "\u2014");
    document.getElementById("bench-out")?.setAttribute("data-failed", "1");
    document.getElementById("bench-note")?.removeAttribute("hidden");
}
bench().catch(fail);
