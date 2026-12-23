/**
 * Three days, an exam at the end, and six hours to spend.
 *
 * Tap the board to put your study hours wherever you like. The score is not a
 * guess: every arrangement is run through the memory model hour by hour,
 * through the nights the night simulator produces, and scored at the moment
 * the exam starts.
 *
 * Then let the coach play the same six hours and see where it puts them.
 */
import { evaluate, makePlan, baselines, nightCount } from "../engine/coach.js";
import { defaultModel } from "../engine/memory.js";
import { typicalSleeper } from "../engine/night.js";
import { DAY, hourOfDay } from "../engine/clock.js";
import { PENS, INK, DIM, fit, grid, label, bar } from "./paint.js";
import { Spring } from "./motion.js";
const DAYS = 3;
const FIRST_HOUR = 8;
const LAST_HOUR = 23; // the board runs to midnight
const GUTTER = 48; // room on the right for the exam itself
export class ExamRoom {
    canvas;
    ctx;
    w = 0;
    h = 0;
    blocks = [];
    coach = null;
    showCoach = false;
    yours = null;
    scoreSpring = new Spring(0);
    coachSpring = new Spring(0);
    dirty = true;
    sleepBonus = 1.35;
    onChange;
    constructor(canvas, onChange) {
        this.canvas = canvas;
        this.onChange = onChange;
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
            model: { ...defaultModel, sleepBonus: this.sleepBonus },
            seed: 4,
        };
    }
    start() {
        this.resize();
        window.addEventListener("resize", () => {
            this.resize();
            this.dirty = true;
        });
        this.canvas.addEventListener("pointerdown", (e) => this.tap(e));
        this.score();
        requestAnimationFrame(() => this.frame());
    }
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.w = Math.max(300, rect.width);
        this.h = this.w < 560 ? 240 : 280;
        this.ctx = fit(this.canvas, this.w, this.h);
    }
    get gridX() {
        return 36;
    }
    get gridW() {
        return this.w - 50 - GUTTER;
    }
    get colW() {
        return this.gridW / DAYS;
    }
    get rows() {
        return LAST_HOUR - FIRST_HOUR;
    }
    get rowH() {
        return (this.h - 86) / this.rows;
    }
    cellOf(x, y) {
        const day = Math.floor((x - this.gridX) / this.colW);
        const row = Math.floor((y - 30) / this.rowH);
        if (day < 0 || day >= DAYS || row < 0 || row >= this.rows)
            return null;
        const at = day * DAY + FIRST_HOUR + row;
        const b = this.brief();
        if (at + 1 > b.exam)
            return null;
        return at;
    }
    tap(e) {
        const r = this.canvas.getBoundingClientRect();
        const at = this.cellOf(e.clientX - r.left, e.clientY - r.top);
        if (at === null)
            return;
        const i = this.blocks.findIndex((b) => b.at === at);
        if (i >= 0)
            this.blocks.splice(i, 1);
        else if (this.blocks.length < 6)
            this.blocks.push({ at, length: 1 });
        this.blocks.sort((a, b) => a.at - b.at);
        this.score();
        e.preventDefault();
    }
    score() {
        const b = this.brief();
        const beds = Array.from({ length: nightCount(b) }, () => b.usualBedtime);
        this.yours = evaluate(b, this.blocks, beds);
        this.scoreSpring.to(this.yours.score);
        if (this.showCoach && !this.coach)
            this.coach = makePlan(b);
        this.coachSpring.to(this.coach ? this.coach.score : 0);
        this.onChange?.(this.yours.score, this.coach?.score ?? 0, this.sleepBonus);
        this.dirty = true;
    }
    /** Reveal the coach's own plan on the board. */
    revealCoach() {
        this.showCoach = true;
        this.coach = makePlan(this.brief());
        this.score();
    }
    /** Put the coach's plan on the board as yours, so it can be edited. */
    takeCoachPlan() {
        this.revealCoach();
        if (this.coach)
            this.blocks = this.coach.blocks.map((b) => ({ ...b }));
        this.score();
    }
    clear() {
        this.blocks = [];
        this.score();
    }
    /** Change how much a night is worth and replan. */
    setSleepBonus(bonus) {
        this.sleepBonus = bonus;
        this.coach = this.showCoach ? makePlan(this.brief()) : null;
        this.score();
    }
    /** What an all-nighter and an even spread score, for the same six hours. */
    references() {
        const out = {};
        for (const [name, plan] of Object.entries(baselines(this.brief())))
            out[name] = plan.score;
        return out;
    }
    frame() {
        const moving = !this.scoreSpring.settled || !this.coachSpring.settled;
        this.scoreSpring.step();
        this.coachSpring.step();
        if (this.dirty || moving) {
            this.draw();
            this.dirty = false;
        }
        requestAnimationFrame(() => this.frame());
    }
    draw() {
        const ctx = this.ctx;
        grid(ctx, this.w, this.h);
        const top = 30;
        for (let d = 0; d < DAYS; d++) {
            const x = this.gridX + d * this.colW;
            ctx.textAlign = "center";
            label(ctx, ["today", "tomorrow", "day after"][d], x + this.colW / 2, 18, DIM, 10);
            ctx.textAlign = "left";
            // Night shading at the foot of each column.
            ctx.fillStyle = "rgba(62,155,212,0.08)";
            const nightRow = 23 - FIRST_HOUR - 1;
            ctx.fillRect(x + 1, top + nightRow * this.rowH, this.colW - 2, this.rowH * 1.4);
        }
        for (let r = 0; r < this.rows; r++) {
            const y = top + r * this.rowH;
            const hour = FIRST_HOUR + r;
            if (hour % 3 === 0)
                label(ctx, `${hour > 12 ? hour - 12 : hour}${hour >= 12 ? "p" : "a"}`, 4, y + this.rowH * 0.75, DIM, 9);
            ctx.strokeStyle = "rgba(128,170,200,0.06)";
            ctx.beginPath();
            ctx.moveTo(this.gridX, Math.round(y) + 0.5);
            ctx.lineTo(this.gridX + this.gridW, Math.round(y) + 0.5);
            ctx.stroke();
        }
        const place = (at) => {
            const day = Math.floor(at / DAY);
            const row = hourOfDay(at) - FIRST_HOUR;
            return { x: this.gridX + day * this.colW, y: top + row * this.rowH };
        };
        if (this.showCoach && this.coach) {
            for (const b of this.coach.blocks) {
                const { x, y } = place(b.at);
                ctx.strokeStyle = PENS.deep;
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 3]);
                ctx.strokeRect(x + 3, y + 1, this.colW - 6, this.rowH - 2);
                ctx.setLineDash([]);
            }
        }
        for (const b of this.blocks) {
            const { x, y } = place(b.at);
            bar(ctx, x + 4, y + 1, this.colW - 8, this.rowH - 2, PENS.light, 3);
        }
        // The exam itself, standing in the gutter past the last day.
        const examRow = hourOfDay(this.brief().exam) - FIRST_HOUR;
        const ex = { x: this.gridX + this.gridW + 8, y: top + examRow * this.rowH };
        ctx.strokeStyle = PENS.rem;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.round(ex.x) + 0.5, top);
        ctx.lineTo(Math.round(ex.x) + 0.5, ex.y);
        ctx.stroke();
        ctx.fillStyle = PENS.rem;
        ctx.fillRect(ex.x, ex.y - 1, GUTTER - 16, 3);
        label(ctx, "exam", ex.x, ex.y + 15, PENS.rem, 10);
        label(ctx, "9am", ex.x, ex.y + 27, DIM, 9);
        // Two scores, as bars along the foot.
        const footY = this.h - 40;
        const maxW = this.gridW;
        label(ctx, "you", 4, footY + 9, INK, 10);
        bar(ctx, this.gridX, footY, Math.max(2, maxW * this.scoreSpring.value), 10, PENS.light, 3);
        label(ctx, `${Math.round(this.scoreSpring.value * 100)}%`, this.gridX + Math.max(2, maxW * this.scoreSpring.value) + 6, footY + 9, INK, 11);
        if (this.showCoach) {
            label(ctx, "coach", 4, footY + 27, PENS.deep, 10);
            bar(ctx, this.gridX, footY + 18, Math.max(2, maxW * this.coachSpring.value), 10, PENS.deep, 3);
            label(ctx, `${Math.round(this.coachSpring.value * 100)}%`, this.gridX + Math.max(2, maxW * this.coachSpring.value) + 6, footY + 27, PENS.deep, 11);
        }
        label(ctx, `${this.blocks.length} of 6 hours placed`, this.gridX, 18, DIM, 10);
    }
}
