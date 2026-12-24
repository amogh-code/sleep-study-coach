/**
 * The first screen: pull the night across a brain and watch it remember.
 *
 * Six real human doodles go into a network of 1600 units. Awake, it cannot
 * finish any of them - the memories sit on top of each other. Drag the night
 * across and it sleeps: replaying scraps in deep sleep, running free and
 * unlearning its own mush in REM. The guesses sharpen under your finger.
 *
 * Nothing is precomputed and nothing is faked. Every frame of this runs the
 * network for real, which is why dragging slowly feels like work.
 */
import { DreamNet, SIDE, fromMask, nightSchedule } from "../engine/dream.js";
import { PENS, INK, DIM, fit, grid, pattern, label, bar } from "./paint.js";
import { loadDoodles } from "./doodles.js";
import { Spring, reducedMotion } from "./motion.js";
const SHOWN = 6;
const HIDE_FROM = SIDE / 2;
export class Hero {
    net = new DreamNet(17);
    doodles = [];
    beats = [];
    snapshots = [];
    done = 0;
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
        for (const d of this.doodles)
            this.net.learn(fromMask(d.cells));
        this.beats = nightSchedule(SHOWN, 6, SHOWN, 26);
        this.snapshots.push(this.snapshot(0, "awake"));
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.bind();
        requestAnimationFrame(() => this.frame());
    }
    snapshot(beat, phase) {
        // One settle per drawing, not two: reading a drawing back is the most
        // expensive thing on this page.
        const read = this.doodles.map((_, i) => this.net.recall(i));
        const guesses = read.map((r) => r.state);
        let score = 0;
        for (const r of read)
            score += r.score;
        return { beat, score: score / this.doodles.length, guesses, phase };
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
    /**
     * Sleep the network forward, one beat a frame.
     *
     * A single beat of this network costs about as long as a whole frame, so
     * running four of them to keep up with a fast drag dropped the page to 25
     * frames a second. Instead the night runs on quietly from the moment the
     * page opens, a beat at a time, and the handle plays back whatever has been
     * computed. By the time anyone has read the sentence above it, the whole
     * night is ready and dragging is instant.
     */
    advance() {
        const want = this.beats.length;
        if (this.done >= want)
            return;
        const budget = reducedMotion() ? 24 : 1; // beats per frame
        let run = 0;
        while (this.done < want && run < budget) {
            const beat = this.beats[this.done];
            if (beat.phase === "deep")
                this.net.deepBeat(beat.index);
            else
                this.net.remBeat();
            this.done++;
            run++;
        }
        const last = this.snapshots[this.snapshots.length - 1];
        if (this.done - last.beat >= 8 || this.done === this.beats.length) {
            this.snapshots.push(this.snapshot(this.done, this.beats[Math.max(0, this.done - 1)].phase));
            if (this.done === this.beats.length)
                this.canvas.dataset.night = "ready";
        }
    }
    shownSnapshot() {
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
        this.advance();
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
            const target = this.net.stored[i];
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
