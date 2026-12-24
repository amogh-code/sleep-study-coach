/**
 * The guess on the front page.
 *
 * Six real drawings go into the same network the laboratory uses, each with
 * its right half rubbed out. You say how much you think one night gives back,
 * then the night actually runs, here, in front of you. Nothing is scripted:
 * the number at the end is whatever the network manages.
 */
import { SIDE, fromMask } from "../engine/dream.js";
import { loadDoodles } from "./doodles.js";
import { runNight } from "./nightrun.js";
import { PENS, INK, DIM, fit, grid, pattern, label } from "./paint.js";
const SHOWN = 6;
const HIDE_FROM = SIDE / 2;
export class Guess {
    canvas;
    ctx;
    w = 0;
    h = 0;
    doodles = [];
    truth = [];
    guesses = [];
    beats = 1;
    done = 0;
    score = 0;
    running = false;
    finished = false;
    going = null;
    onScore;
    constructor(canvas, onScore) {
        this.canvas = canvas;
        this.onScore = onScore;
    }
    async start() {
        const all = await loadDoodles();
        const seen = new Set();
        for (const d of all) {
            if (seen.has(d.word))
                continue;
            seen.add(d.word);
            this.doodles.push(d);
            if (this.doodles.length === SHOWN)
                break;
        }
        for (const d of this.doodles)
            this.truth.push(fromMask(d.cells));
        // Before the night runs, the drawings are shown as they were handed over:
        // the left half, and nothing at all in the half that was rubbed out.
        this.guesses = this.truth.map((p) => {
            const half = p.slice();
            for (let i = 0; i < half.length; i++) {
                if (i % SIDE >= HIDE_FROM)
                    half[i] = -1;
            }
            return half;
        });
        this.resize();
        window.addEventListener("resize", () => {
            this.resize();
            this.draw();
        });
        this.draw();
    }
    /** Let the night run. The work happens off this thread; we just draw. */
    go() {
        if (this.running || this.finished)
            return;
        this.running = true;
        this.going = runNight({
            cells: this.doodles.map((d) => d.cells),
            seed: 17,
            every: 6,
            onSnapshot: (s) => {
                this.beats = s.beats;
                this.done = s.beat;
                this.guesses = s.guesses;
                this.score = s.score;
                this.onScore(s.score);
                this.draw();
                if (s.done) {
                    this.running = false;
                    this.finished = true;
                }
            },
            onError: () => {
                this.running = false;
            },
        });
    }
    /** Stop the night early, if the page goes away before it ends. */
    stop() {
        this.going?.stop();
    }
    get answer() {
        return Math.round(this.score * 100);
    }
    get over() {
        return this.finished;
    }
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.w = Math.max(240, Math.round(rect.width));
        const across = this.w < 480 ? 3 : 6;
        const tile = Math.min(104, (this.w - (across - 1) * 8) / across);
        const rows = Math.ceil(SHOWN / across);
        this.h = Math.round(rows * (tile + 24) + 34);
        this.ctx = fit(this.canvas, this.w, this.h);
    }
    draw() {
        const ctx = this.ctx;
        grid(ctx, this.w, this.h);
        const across = this.w < 480 ? 3 : 6;
        const tile = Math.min(104, (this.w - (across - 1) * 8) / across);
        const left = Math.max(0, (this.w - (across * tile + (across - 1) * 8)) / 2);
        for (let i = 0; i < this.doodles.length; i++) {
            const col = i % across;
            const row = (i / across) | 0;
            const x = left + col * (tile + 8);
            const y = 10 + row * (tile + 24);
            ctx.strokeStyle = "rgba(128,170,200,0.18)";
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, tile, tile);
            // The half that was never taken away, always in ink.
            pattern(ctx, this.truth[i], x, y, tile, "rgba(230,238,245,0.30)");
            // What the network thinks, scored against the truth.
            pattern(ctx, this.guesses[i], x, y, tile, INK, this.truth[i], HIDE_FROM);
            ctx.textAlign = "center";
            label(ctx, this.doodles[i].word, x + tile / 2, y + tile + 15, DIM, 10);
            ctx.textAlign = "left";
        }
        // The night's progress, as a pen line under the tiles.
        const barY = this.h - 12;
        ctx.strokeStyle = "rgba(128,170,200,0.2)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left, barY);
        ctx.lineTo(this.w - left, barY);
        ctx.stroke();
        const run = this.done / Math.max(1, this.beats);
        ctx.strokeStyle = this.finished ? PENS.light : PENS.deep;
        ctx.beginPath();
        ctx.moveTo(left, barY);
        ctx.lineTo(left + (this.w - 2 * left) * run, barY);
        ctx.stroke();
    }
}
