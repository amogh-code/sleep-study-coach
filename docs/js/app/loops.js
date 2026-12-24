/**
 * The three moving pictures, one for each room of the tool.
 *
 * They are drawn here rather than loaded, so a page is whole on its first
 * frame even on a slow phone, and they use the same pens as the rooms they
 * stand for. Any page can hang them on a canvas with LoopStrip.
 */
import { PENS, INK, fit, grid } from "./paint.js";
import { reducedMotion } from "./motion.js";
/* ---- the three pictures ------------------------------------------------ */
/** A drawing with its lower half missing, filled back in as the night passes. */
const brainLoop = (ctx, w, h, t) => {
    const cut = h * 0.52;
    const sweep = 0.12 + 0.76 * t; // where the night has reached, left to right
    const edge = w * sweep;
    // The drawing: a house, in two halves. The top is always there.
    const strokes = [
        [[0.22, 0.74], [0.22, 0.42], [0.5, 0.22], [0.78, 0.42], [0.78, 0.74]],
        [[0.22, 0.74], [0.78, 0.74]],
        [[0.42, 0.74], [0.42, 0.56], [0.58, 0.56], [0.58, 0.74]],
        [[0.3, 0.5], [0.38, 0.5], [0.38, 0.58], [0.3, 0.58], [0.3, 0.5]],
    ];
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const stroke of strokes) {
        // Above the cut, solid ink. Below it, faint until the night reaches it.
        for (const solid of [false, true]) {
            ctx.beginPath();
            let drawing = false;
            for (let i = 0; i < stroke.length; i++) {
                const [px, py] = stroke[i];
                const x = px * w;
                const y = py * h;
                const below = y > cut;
                const reached = x <= edge;
                const isSolid = !below || reached;
                if (isSolid !== solid) {
                    drawing = false;
                    continue;
                }
                if (!drawing) {
                    ctx.moveTo(x, y);
                    drawing = true;
                }
                else {
                    ctx.lineTo(x, y);
                }
            }
            ctx.strokeStyle = solid ? INK : "rgba(132, 152, 168, 0.22)";
            ctx.stroke();
        }
    }
    // The night itself: a soft band falling down the picture.
    const band = ctx.createLinearGradient(edge - 26, 0, edge + 8, 0);
    band.addColorStop(0, "rgba(62, 155, 212, 0)");
    band.addColorStop(1, "rgba(62, 155, 212, 0.5)");
    ctx.fillStyle = band;
    ctx.fillRect(edge - 26, 0, 34, h);
    ctx.strokeStyle = PENS.deep;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(edge, 0);
    ctx.lineTo(edge, h);
    ctx.stroke();
};
/** A hypnogram, with the bedtime tab sliding late and the deep blocks going. */
const nightLoop = (ctx, w, h, t) => {
    const late = Math.sin(t * Math.PI * 2) * 0.5 + 0.5; // 0 normal, 1 wrecked
    const top = h * 0.22;
    const rows = [PENS.awake, PENS.rem, PENS.light, PENS.deep];
    const rowH = (h * 0.62) / rows.length;
    for (let i = 0; i < rows.length; i++) {
        ctx.strokeStyle = "rgba(128, 170, 200, 0.14)";
        ctx.lineWidth = 1;
        const y = Math.round(top + i * rowH) + 0.5;
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w - 8, y);
        ctx.stroke();
    }
    // The trace: down into deep early, up into dreams late.
    const left = 10 + late * (w - 40) * 0.26;
    const right = w - 10;
    const span = right - left;
    const depth = (u) => {
        // u is 0..1 across the night. Deep early, REM late, lighter as it goes.
        const deep = Math.exp(-u * 3.1) * (1 - late * 0.62);
        const rem = Math.max(0, u - 0.35) * 1.3 * (1 - late * 0.45);
        const wobble = Math.sin(u * Math.PI * 7.5) * 0.14;
        return Math.min(3, Math.max(0, 2.3 * deep - rem + 1.1 + wobble));
    };
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
        const u = i / 90;
        const x = left + u * span;
        const y = top + depth(u) * rowH + rowH * 0.5;
        if (i === 0)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y);
    }
    ctx.strokeStyle = PENS.light;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
    // The two tabs you drag.
    const tab = (x, colour) => {
        ctx.fillStyle = colour;
        ctx.fillRect(x - 4, top - 13, 8, 10);
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, top - 3);
        ctx.lineTo(x, h - 10);
        ctx.stroke();
    };
    ctx.globalAlpha = 0.85;
    tab(left, PENS.awake);
    tab(right, PENS.awake);
    ctx.globalAlpha = 1;
    // A coffee, dropped in late.
    const cx = left + span * 0.12;
    const cy = h - 16;
    ctx.strokeStyle = PENS.rem;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.lineTo(cx - 4, cy + 2);
    ctx.lineTo(cx + 4, cy + 2);
    ctx.lineTo(cx + 5, cy - 6);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 7, cy - 2, 3, -1.2, 1.2);
    ctx.stroke();
};
/** Six study hours dropping onto a three-day board, with the exam at the end. */
const examLoop = (ctx, w, h, t) => {
    const top = h * 0.18;
    const bottom = h - 16;
    const cols = 3;
    const colW = (w - 28) / cols;
    for (let c = 0; c <= cols; c++) {
        const x = Math.round(14 + c * colW) + 0.5;
        ctx.strokeStyle = "rgba(128, 170, 200, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
    }
    // Six blocks, each falling in turn and settling.
    const blocks = [
        [0, 0.12], [0, 0.62], [1, 0.3], [1, 0.76], [2, 0.2], [2, 0.54],
    ];
    const height = bottom - top;
    for (let i = 0; i < blocks.length; i++) {
        const [col, at] = blocks[i];
        const phase = (t * blocks.length - i + blocks.length) % blocks.length;
        const fall = Math.min(1, Math.max(0, phase)); // 0 just released, 1 landed
        const eased = 1 - Math.pow(1 - Math.min(1, fall), 3);
        const y = top + (at * height) * eased - (1 - eased) * 20;
        const x = 18 + col * colW;
        ctx.globalAlpha = 0.35 + 0.65 * eased;
        ctx.fillStyle = PENS.deep;
        ctx.fillRect(x, y, colW - 8, 11);
        ctx.globalAlpha = 1;
    }
    // The exam, standing past the last day.
    ctx.strokeStyle = PENS.rem;
    ctx.lineWidth = 2;
    const ex = w - 10;
    ctx.beginPath();
    ctx.moveTo(ex, top);
    ctx.lineTo(ex, top + height * 0.34);
    ctx.stroke();
    ctx.fillStyle = PENS.rem;
    ctx.fillRect(ex - 14, top + height * 0.34 - 1, 14, 3);
};
export const PICTURES = [
    { caption: "Pull a night across a brain", paint: brainLoop, period: 3.4 },
    { caption: "Wreck a night, watch it break", paint: nightLoop, period: 6 },
    { caption: "Beat the coach to Thursday", paint: examLoop, period: 5 },
];
/**
 * Runs the pictures on every canvas marked with data-loop inside a root.
 * Still pictures when the reader asked for less motion.
 */
export class LoopStrip {
    canvases = [];
    contexts = [];
    raf = 0;
    started = 0;
    stopped = false;
    root;
    tall;
    constructor(root, tall = 150) {
        this.root = root;
        this.tall = tall;
    }
    start() {
        this.canvases = Array.from(this.root.querySelectorAll("[data-loop]"));
        if (!this.canvases.length)
            return;
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.started = performance.now();
        this.frame();
    }
    stop() {
        this.stopped = true;
        cancelAnimationFrame(this.raf);
    }
    resize() {
        this.contexts = this.canvases.map((c) => {
            const rect = c.parentElement.getBoundingClientRect();
            const w = Math.max(120, Math.round(rect.width));
            const tall = window.innerWidth < 700 ? Math.min(120, this.tall) : this.tall;
            const h = Math.round(Math.min(tall, Math.max(92, w * 0.66)));
            return fit(c, w, h);
        });
    }
    frame = () => {
        if (this.stopped)
            return;
        const still = reducedMotion();
        const elapsed = (performance.now() - this.started) / 1000;
        for (let i = 0; i < this.contexts.length; i++) {
            const ctx = this.contexts[i];
            const canvas = this.canvases[i];
            const w = Number(canvas.style.width.replace("px", ""));
            const h = Number(canvas.style.height.replace("px", ""));
            const which = Number(canvas.dataset.loop) || (i % PICTURES.length) + 1;
            const picture = PICTURES[(which - 1) % PICTURES.length];
            const t = still ? 0.62 : (elapsed % picture.period) / picture.period;
            ctx.clearRect(0, 0, w, h);
            grid(ctx, w, h, 14);
            picture.paint(ctx, w, h, t);
        }
        if (still)
            return;
        this.raf = requestAnimationFrame(this.frame);
    };
}
