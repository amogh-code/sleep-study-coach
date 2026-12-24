/**
 * The guess on the front page.
 *
 * Six real drawings go into the same network the laboratory uses, each with
 * its right half rubbed out. You say how much you think one night gives back,
 * then the night actually runs, here, in front of you. Nothing is scripted:
 * the number at the end is whatever the network manages.
 */
import { DreamNet, SIDE, fromMask, nightSchedule } from "../engine/dream.js";
import { loadDoodles } from "./doodles.js";
import { PENS, INK, DIM, fit, grid, pattern, label } from "./paint.js";
import { reducedMotion } from "./motion.js";
const SHOWN = 6;
const HIDE_FROM = SIDE / 2;
export class Guess {
    canvas;
    ctx;
    w = 0;
    h = 0;
    net = new DreamNet(17);
    doodles = [];
    truth = [];
    guesses = [];
    scores = [];
    beats = [];
    done = 0;
    score = 0;
    running = false;
    finished = false;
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
        for (const d of this.doodles) {
            const p = fromMask(d.cells);
            this.truth.push(p);
            this.net.learn(p);
        }
        this.beats = nightSchedule(SHOWN, 6, SHOWN, 26);
        this.guesses = this.doodles.map((_, i) => this.net.recall(i).state);
        this.scores = this.doodles.map((_, i) => this.net.recall(i).score);
        this.read(-1, this.doodles.length);
        this.resize();
        window.addEventListener("resize", () => {
            this.resize();
            this.draw();
        });
        this.draw();
    }
    /**
     * Ask the network what it thinks some of the drawings look like now.
     * Reading one back means settling the whole network, so only a couple are
     * read per update; the rest keep their last picture until their turn.
     */
    read(from, count) {
        const n = this.doodles.length;
        const start = from < 0 ? 0 : from;
        for (let k = 0; k < count && k < n; k++) {
            const i = (start + k) % n;
            const r = this.net.recall(i);
            this.guesses[i] = r.state;
            this.scores[i] = r.score;
        }
        let total = 0;
        for (const v of this.scores)
            total += v;
        this.score = total / Math.max(1, n);
        this.onScore(this.score);
        return (start + count) % n;
    }
    /** Let the night run, beat by beat, drawing as it goes. */
    run() {
        if (this.running || this.finished)
            return;
        this.running = true;
        // Reading all six drawings back means six full settles, so it happens
        // every few beats, not every frame. Without this the page drops to 8 fps.
        // One beat of this network costs about a frame, so the night runs a beat
        // at a time and the six drawings are read back in pairs, round robin.
        const budget = reducedMotion() ? 40 : 1;
        const readEvery = 3;
        let sinceRead = 0;
        let next = 0;
        const step = () => {
            let n = 0;
            while (this.done < this.beats.length && n < budget) {
                const beat = this.beats[this.done];
                if (beat.phase === "deep")
                    this.net.deepBeat(beat.index);
                else
                    this.net.remBeat();
                this.done++;
                n++;
                sinceRead++;
            }
            if (sinceRead >= readEvery || this.done >= this.beats.length) {
                sinceRead = 0;
                const whole = this.done >= this.beats.length;
                next = this.read(whole ? -1 : next, whole ? this.doodles.length : 2);
                this.draw();
            }
            if (this.done < this.beats.length) {
                requestAnimationFrame(step);
            }
            else {
                this.running = false;
                this.finished = true;
            }
        };
        requestAnimationFrame(step);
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
        const run = this.done / Math.max(1, this.beats.length);
        ctx.strokeStyle = this.finished ? PENS.light : PENS.deep;
        ctx.beginPath();
        ctx.moveTo(left, barY);
        ctx.lineTo(left + (this.w - 2 * left) * run, barY);
        ctx.stroke();
    }
}
