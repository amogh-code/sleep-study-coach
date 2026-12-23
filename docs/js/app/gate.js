/**
 * The way in.
 *
 * Before anything else happens, a stranger gets one screen: what this is,
 * what we think everyone else leaves out, three moving pictures of the three
 * things they will do, and what they walk away with. One button.
 *
 * The three pictures are drawn here rather than loaded, so the screen is
 * whole on the first frame even on a slow phone. Each one is a loop of the
 * room it stands for, in the same pens as the room itself.
 */
import { PENS, INK, fit, grid } from "./paint.js";
import { reducedMotion } from "./motion.js";
const SEEN_KEY = "sleep-study-coach.seen";
/** Has this browser been here before? Storage can be off; that is fine. */
function seenBefore() {
    try {
        return window.localStorage.getItem(SEEN_KEY) === "yes";
    }
    catch {
        return false;
    }
}
function remember() {
    try {
        window.localStorage.setItem(SEEN_KEY, "yes");
    }
    catch {
        /* private window, or storage full. Nothing here needs it. */
    }
}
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
const PICTURES = [
    { caption: "Pull a night across a brain", paint: brainLoop, period: 3.4 },
    { caption: "Wreck a night, watch it break", paint: nightLoop, period: 6 },
    { caption: "Beat the coach to Thursday", paint: examLoop, period: 5 },
];
/* ---- the screen -------------------------------------------------------- */
export class Gate {
    root;
    canvases = [];
    contexts = [];
    raf = 0;
    started = 0;
    closed = false;
    onOpen;
    constructor(root, onOpen) {
        this.root = root;
        this.onOpen = onOpen;
    }
    start() {
        this.canvases = Array.from(this.root.querySelectorAll("[data-loop]"));
        this.contexts = [];
        const back = this.root.querySelector("[data-returning]");
        if (back)
            back.hidden = !seenBefore();
        this.root.querySelector("[data-start]")?.addEventListener("click", () => this.open());
        this.root.querySelector("[data-skip]")?.addEventListener("click", () => this.open());
        window.addEventListener("keydown", (e) => {
            if (this.closed)
                return;
            if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                this.open();
            }
        });
        document.body.classList.add("gated");
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.started = performance.now();
        this.frame();
    }
    resize() {
        this.contexts = this.canvases.map((c) => {
            const rect = c.parentElement.getBoundingClientRect();
            const w = Math.max(120, Math.round(rect.width));
            const tall = window.innerWidth < 700 ? 120 : 150;
            const h = Math.round(Math.min(tall, Math.max(92, w * 0.66)));
            return fit(c, w, h);
        });
    }
    frame = () => {
        if (this.closed)
            return;
        const still = reducedMotion();
        const elapsed = (performance.now() - this.started) / 1000;
        for (let i = 0; i < this.contexts.length; i++) {
            const ctx = this.contexts[i];
            const canvas = this.canvases[i];
            const w = Number(canvas.style.width.replace("px", ""));
            const h = Number(canvas.style.height.replace("px", ""));
            const picture = PICTURES[i % PICTURES.length];
            const t = still ? 0.62 : (elapsed % picture.period) / picture.period;
            ctx.clearRect(0, 0, w, h);
            grid(ctx, w, h, 14);
            picture.paint(ctx, w, h, t);
        }
        if (still)
            return; // one frame is the whole picture
        this.raf = requestAnimationFrame(this.frame);
    };
    /** Let them in. */
    open() {
        if (this.closed)
            return;
        this.closed = true;
        cancelAnimationFrame(this.raf);
        remember();
        this.root.classList.add("is-gone");
        document.body.classList.remove("gated");
        window.setTimeout(() => {
            this.root.hidden = true;
        }, 520);
        this.onOpen();
    }
}
/** The captions, so the page and the pictures cannot drift apart. */
export const GATE_CAPTIONS = PICTURES.map((p) => p.caption);
