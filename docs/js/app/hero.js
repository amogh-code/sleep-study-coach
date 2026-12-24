/**
 * The first screen: pull the night across a brain and watch it remember.
 *
 * Six real human doodles go into a network of 1600 units. Awake, it cannot
 * finish any of them - the memories sit on top of each other. Drag the night
 * across and it sleeps: replaying scraps in deep sleep, running free and
 * unlearning its own mush in REM. The guesses sharpen under your finger.
 *
 * Nothing is faked: the network really sleeps. It sleeps in a worker, from
 * the moment the page opens, so the page itself never stutters; the handle
 * plays back whatever has been computed, which after a few seconds is the
 * whole night.
 */
import { SIDE, fromMask, nightSchedule } from "../engine/dream.js";
import { runNight } from "./nightrun.js";
import { PENS, INK, DIM, fit, grid, pattern, label, bar } from "./paint.js";
import { loadDoodles } from "./doodles.js";
import { Spring } from "./motion.js";
const SHOWN = 6;
const HIDE_FROM = SIDE / 2;
export class Hero {
    doodles = [];
    /** The shape of the night: the same list the worker is sleeping through. */
    beats = [];
    truth = [];
    snapshots = [];
    /** Kept so the night can be stopped if the room is ever taken down. */
    run = null;
    handle = new Spring(0, 0.16, 0.74);
    dragging = false;
    dirty = true;
    canvas;
    ctx;
    width = 0;
    height = 0;
    trackTop = 0;
    onProgress;
    constructor(canvas, onProgress) {
        this.canvas = canvas;
        this.onProgress = onProgress;
    }
    async start() {
        const all = await loadDoodles();
        // One of each word, so the six are easy to tell apart.
        const seen = new Set();
        for (const d of all) {
            if (seen.has(d.word))
                continue;
            seen.add(d.word);
            this.doodles.push(d);
            if (this.doodles.length === SHOWN)
                break;
        }
        this.beats = nightSchedule(SHOWN, 6, SHOWN, 26);
        this.truth = this.doodles.map((d) => fromMask(d.cells));
        this.run = runNight({
            cells: this.doodles.map((d) => d.cells),
            seed: 17,
            every: 8,
            onSnapshot: (s) => {
                this.snapshots.push({ beat: s.beat, score: s.score, guesses: s.guesses, phase: s.phase });
                if (s.done)
                    this.canvas.dataset.night = "ready";
                this.dirty = true;
            },
        });
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.bind();
        requestAnimationFrame(() => this.frame());
    }
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.width = Math.max(300, rect.width);
        const tiles = this.width < 560 ? 3 : 6;
        const tile = Math.min(132, (this.width - (tiles - 1) * 10) / tiles);
        const rows = Math.ceil(SHOWN / tiles);
        this.height = rows * (tile + 34) + 96;
        this.trackTop = this.height - 58;
        this.ctx = fit(this.canvas, this.width, this.height);
        this.dirty = true;
    }
    bind() {
        const pos = (e) => {
            const r = this.canvas.getBoundingClientRect();
            return Math.max(0, Math.min(1, (e.clientX - r.left - 26) / Math.max(1, r.width - 52)));
        };
        this.canvas.addEventListener("pointerdown", (e) => {
            this.dragging = true;
            this.canvas.setPointerCapture(e.pointerId);
            this.handle.to(pos(e));
            e.preventDefault();
        });
        this.canvas.addEventListener("pointermove", (e) => {
            if (this.dragging)
                this.handle.to(pos(e));
        });
        const up = () => {
            this.dragging = false;
        };
        this.canvas.addEventListener("pointerup", up);
        this.canvas.addEventListener("pointercancel", up);
        // Keyboard, for anyone not using a pointer.
        this.canvas.tabIndex = 0;
        this.canvas.setAttribute("role", "slider");
        this.canvas.setAttribute("aria-label", "How far through the night");
        this.canvas.addEventListener("keydown", (e) => {
            const step = e.key === "ArrowRight" ? 0.08 : e.key === "ArrowLeft" ? -0.08 : e.key === "End" ? 1 : 0;
            if (!step)
                return;
            this.handle.to(Math.max(0, Math.min(1, e.key === "End" ? 1 : this.handle.target + step)));
            e.preventDefault();
        });
    }
    /** Stop the night, for anyone taking this room off the page. */
    stop() {
        this.run?.stop();
    }
    shownSnapshot() {
        if (this.snapshots.length === 0)
            return null;
        const want = this.handle.value * this.beats.length;
        let best = this.snapshots[0];
        for (const s of this.snapshots)
            if (s.beat <= want + 3)
                best = s;
        return best;
    }
    frame() {
        // Nothing is drawn when nothing has moved: a still page should cost a
        // still page's worth.
        const moving = !this.handle.settled || this.dragging;
        this.handle.step();
        const before = this.shownSnapshot();
        if (moving || this.shownSnapshot() !== before || this.dirty) {
            this.draw();
            this.dirty = false;
        }
        requestAnimationFrame(() => this.frame());
    }
    draw() {
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;
        grid(ctx, w, h);
        const snap = this.shownSnapshot();
        if (!snap) {
            // The first picture has not arrived yet: show the frame, not a blank.
            label(ctx, "waking the network…", 14, 24, DIM);
            return;
        }
        this.onProgress?.(snap.score);
        const tiles = w < 560 ? 3 : 6;
        const gap = 10;
        const tile = Math.min(132, (w - (tiles - 1) * gap) / tiles);
        const startX = (w - (tiles * tile + (tiles - 1) * gap)) / 2;
        for (let i = 0; i < SHOWN; i++) {
            const col = i % tiles;
            const row = (i / tiles) | 0;
            const x = startX + col * (tile + gap);
            const y = 12 + row * (tile + 34);
            ctx.fillStyle = "rgba(255,255,255,0.025)";
            ctx.fillRect(x, y, tile, tile);
            // The half it was given, then the half it had to invent.
            const target = this.truth[i];
            pattern(ctx, target, x, y, tile, "rgba(230,238,245,0.30)");
            pattern(ctx, snap.guesses[i], x, y, tile, INK, target, HIDE_FROM);
            ctx.strokeStyle = "rgba(128,170,200,0.22)";
            ctx.setLineDash([3, 4]);
            ctx.beginPath();
            ctx.moveTo(x + tile / 2, y);
            ctx.lineTo(x + tile / 2, y + tile);
            ctx.stroke();
            ctx.setLineDash([]);
            label(ctx, this.doodles[i].word, x, y + tile + 15, DIM, 11);
        }
        // The night, as a track you pull across.
        const trackX = 26;
        const trackW = w - 52;
        const ty = this.trackTop;
        ctx.strokeStyle = "rgba(128,170,200,0.3)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(trackX, ty);
        ctx.lineTo(trackX + trackW, ty);
        ctx.stroke();
        // Behind the track, the night itself: a bar per beat in its own colour.
        const per = trackW / this.beats.length;
        for (let i = 0; i < this.beats.length; i += 1) {
            const beat = this.beats[i];
            const bx = trackX + i * per;
            const done = i < this.handle.value * this.beats.length;
            ctx.fillStyle = done
                ? beat.phase === "deep"
                    ? PENS.deep
                    : PENS.rem
                : "rgba(128,170,200,0.14)";
            const bh = beat.phase === "deep" ? 13 : 8;
            ctx.fillRect(bx, ty - bh, Math.max(1, per - 0.6), bh);
        }
        const hx = trackX + this.handle.value * trackW;
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(hx, ty, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0B1520";
        ctx.beginPath();
        ctx.arc(hx, ty, 4, 0, Math.PI * 2);
        ctx.fill();
        label(ctx, "11 pm", trackX, ty + 24, DIM);
        ctx.textAlign = "right";
        label(ctx, "7 am", trackX + trackW, ty + 24, DIM);
        ctx.textAlign = "left";
        // How much of the hidden half it is getting right, as one bar.
        const pct = Math.round(Math.max(0, snap.score) * 100);
        ctx.textAlign = "center";
        label(ctx, `${pct}% of the hidden half`, w / 2, ty + 24, snap.score > 0.6 ? PENS.light : DIM);
        ctx.textAlign = "left";
        bar(ctx, trackX, ty + 32, Math.max(2, trackW * Math.max(0, snap.score)), 4, snap.score > 0.6 ? PENS.light : PENS.rem, 2);
    }
}
