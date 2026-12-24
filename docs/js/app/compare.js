/**
 * Three ways to spend the same six hours, scored live by the same simulator
 * the coach uses. Nothing here is a stored result: every bar is computed in
 * the browser when the page loads, and again whenever a new week is dealt.
 */
import { makePlan, baselines } from "../engine/coach.js";
import { defaultModel } from "../engine/memory.js";
import { typicalSleeper } from "../engine/night.js";
import { fit, grid, bar, label, INK, DIM } from "./paint.js";
import { reducedMotion } from "./motion.js";
const DAY = 24;
const FIRST_HOUR = 8;
const DAYS = 3;
export class Compare {
    canvas;
    ctx;
    w = 0;
    h = 0;
    rows = [];
    seed = 4;
    moving = false;
    constructor(canvas) {
        this.canvas = canvas;
    }
    brief() {
        return {
            items: Array.from({ length: 24 }, (_, i) => ({
                id: `i${i}`,
                front: `fact ${i + 1}`,
                difficulty: 0.85 + (i % 5) * 0.08,
            })),
            start: FIRST_HOUR,
            exam: DAYS * DAY + 9,
            budget: 6,
            blockLength: 1,
            earliestHour: FIRST_HOUR,
            latestHour: 22,
            sleeper: typicalSleeper,
            usualBedtime: 23,
            usualWake: 7,
            model: defaultModel,
            seed: this.seed,
        };
    }
    /** Run the three plans and set the bars going. */
    run() {
        const brief = this.brief();
        const base = baselines(brief);
        const coach = makePlan(brief);
        const next = [
            {
                name: "All six hours the night before",
                note: `in bed at ${fmtHour(base["All-nighter"].bedtimes.at(-1) ?? 23)} · awake ${awake(base["All-nighter"])} out of 100 in the exam`,
                score: base["All-nighter"].score,
            },
            {
                name: "Evenly spread over the three days",
                note: `normal bedtimes · awake ${awake(base["Evenly spread"])} out of 100`,
                score: base["Evenly spread"].score,
            },
            {
                name: "The coach's plan",
                note: `in bed at ${fmtHour(coach.bedtimes[0] ?? 23)} · awake ${awake(coach)} out of 100`,
                score: coach.score,
            },
        ];
        this.rows = next.map((r, i) => ({
            name: r.name,
            note: r.note,
            target: r.score * 100,
            shown: reducedMotion() ? r.score * 100 : (this.rows[i]?.shown ?? 0),
        }));
        this.animate();
    }
    start() {
        this.resize();
        window.addEventListener("resize", () => {
            this.resize();
            this.draw();
        });
        this.run();
    }
    /** Deal a different exam week: a new seed for the night simulation. */
    deal() {
        this.seed = Math.floor(Math.random() * 9000) + 10;
        this.run();
    }
    animate() {
        if (this.moving)
            return;
        this.moving = true;
        const step = () => {
            let settled = true;
            for (const r of this.rows) {
                const gap = r.target - r.shown;
                if (Math.abs(gap) > 0.08) {
                    r.shown += gap * 0.14;
                    settled = false;
                }
                else {
                    r.shown = r.target;
                }
            }
            this.draw();
            if (settled)
                this.moving = false;
            else
                requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.w = Math.max(260, Math.round(rect.width));
        this.h = this.w < 560 ? 300 : 250;
        this.ctx = fit(this.canvas, this.w, this.h);
    }
    draw() {
        const ctx = this.ctx;
        grid(ctx, this.w, this.h);
        const narrow = this.w < 560;
        const left = 14;
        const right = this.w - 14;
        const top = 34;
        const rowH = (this.h - top - 30) / 3;
        const trackTop = narrow ? 44 : 30;
        const best = Math.max(...this.rows.map((r) => r.target));
        // One axis, drawn once, at the foot.
        ctx.strokeStyle = "rgba(128,170,200,0.18)";
        ctx.lineWidth = 1;
        for (let v = 0; v <= 100; v += 25) {
            const x = left + ((right - left) * v) / 100;
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, top - 8);
            ctx.lineTo(Math.round(x) + 0.5, this.h - 26);
            ctx.stroke();
            ctx.textAlign = v === 0 ? "left" : v === 100 ? "right" : "center";
            label(ctx, `${v}`, x, this.h - 10, DIM, 10);
        }
        ctx.textAlign = "left";
        label(ctx, "out of 100 facts still there on exam morning", left, top - 14, DIM, 10);
        this.rows.forEach((r, i) => {
            const y = top + i * rowH;
            const isBest = Math.abs(r.target - best) < 0.01;
            ctx.font = `${isBest ? 700 : 500} ${narrow ? 13 : 14}px ${getComputedStyle(document.body).fontFamily}`;
            ctx.fillStyle = isBest ? INK : "#b7c6d3";
            ctx.fillText(r.name, left, y + 4);
            label(ctx, r.note, left, y + 20, DIM, 10);
            const bw = ((right - left - 56) * r.shown) / 100;
            bar(ctx, left, y + trackTop, Math.max(2, bw), 12, isBest ? "#3E9BD4" : "rgba(62,155,212,0.34)", 4);
            ctx.font = `700 ${narrow ? 13 : 15}px ${getComputedStyle(document.body).fontFamily}`;
            ctx.fillStyle = isBest ? "#3E9BD4" : DIM;
            ctx.fillText(`${Math.round(r.shown)}`, left + Math.max(2, bw) + 8, y + trackTop + 11);
        });
    }
}
function awake(plan) {
    return Math.round(plan.alertnessAtExam);
}
function fmtHour(h) {
    const hour = ((Math.floor(h) % 24) + 24) % 24;
    const mins = Math.round((h - Math.floor(h)) * 60);
    return `${String(hour).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}
