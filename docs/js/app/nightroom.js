/**
 * The chart recorder.
 *
 * Drag the two handles to set when you go to bed and when the alarm goes
 * off. Tap the strip to put a coffee there. The pen redraws the night: every
 * minute of it, scored into stages, by the same two-process model a sleep
 * laboratory would use to predict it.
 *
 * The thing worth noticing is what a late night takes. Cut an hour off the
 * front and you lose deep sleep. Cut an hour off the end and you lose almost
 * nothing but dreaming sleep - because deep sleep is spent early and REM
 * waits until the hours just before the alarm.
 */
import { simulateNight, typicalSleeper } from "../engine/night.js";
import { clockLabel, hourOfDay } from "../engine/clock.js";
import { PENS, INK, DIM, fit, grid, label } from "./paint.js";
import { Spring, reducedMotion } from "./motion.js";
const START = 16; // 4 pm on day zero
const END = 40; // 4 pm the next day
const ROWS = ["awake", "rem", "light", "deep"];
export class NightRoom {
    canvas;
    ctx;
    w = 0;
    h = 0;
    bed = new Spring(23);
    alarm = new Spring(31);
    coffees = [];
    /** A line the pen writes when a tap could not do anything, and when. */
    note = "";
    result;
    dragging = null;
    /** Which tab the keyboard is holding. */
    picked = "bed";
    dirty = true;
    readout;
    constructor(canvas, readout) {
        this.canvas = canvas;
        this.readout = readout;
    }
    start() {
        this.resize();
        window.addEventListener("resize", () => {
            this.resize();
            this.dirty = true;
        });
        this.bind();
        this.run();
        requestAnimationFrame(() => this.frame());
    }
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.w = Math.max(300, rect.width);
        this.h = this.w < 560 ? 250 : 300;
        this.ctx = fit(this.canvas, this.w, this.h);
    }
    get plotX() {
        return 34;
    }
    get plotW() {
        return this.w - 48;
    }
    xOf(t) {
        return this.plotX + ((t - START) / (END - START)) * this.plotW;
    }
    tOf(x) {
        return START + ((x - this.plotX) / this.plotW) * (END - START);
    }
    /**
     * Put a coffee down, or say why it would not matter. Caffeine in this model
     * works on falling asleep, so a cup drunk after lights out would change
     * nothing: rather than let the tap do nothing, the chart says so.
     */
    drop(at) {
        if (at >= this.bed.target - 0.25) {
            this.note = "after lights out, a coffee changes nothing here";
            this.dirty = true;
            window.setTimeout(() => {
                this.note = "";
                this.dirty = true;
            }, 2600);
            return;
        }
        const near = this.coffees.findIndex((c) => Math.abs(c - at) < 0.8);
        if (near >= 0)
            this.coffees.splice(near, 1);
        else if (this.coffees.length < 5)
            this.coffees.push(at);
        this.note = "";
        this.run();
    }
    bind() {
        const local = (e) => {
            const r = this.canvas.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        };
        this.canvas.addEventListener("pointerdown", (e) => {
            const { x, y } = local(e);
            const t = this.tOf(x);
            const nearBed = Math.abs(x - this.xOf(this.bed.target));
            const nearAlarm = Math.abs(x - this.xOf(this.alarm.target));
            if (y > this.h - 54 && Math.min(nearBed, nearAlarm) < 34) {
                this.dragging = nearBed <= nearAlarm ? "bed" : "alarm";
                this.canvas.setPointerCapture(e.pointerId);
            }
            else if (y < this.h - 54) {
                // A tap in the body of the chart leaves a coffee there.
                this.drop(Math.round(t * 2) / 2);
            }
            e.preventDefault();
        });
        this.canvas.addEventListener("pointermove", (e) => {
            if (!this.dragging)
                return;
            const { x } = local(e);
            const t = Math.max(START + 2, Math.min(END - 1, this.tOf(x)));
            if (this.dragging === "bed")
                this.bed.to(Math.min(t, this.alarm.target - 1));
            else
                this.alarm.to(Math.max(t, this.bed.target + 1));
            this.run();
        });
        const up = () => {
            this.dragging = null;
        };
        this.canvas.addEventListener("pointerup", up);
        this.canvas.addEventListener("pointercancel", up);
        // A laptop has a keyboard. Tab to the chart and the arrows move the tabs:
        // left and right move whichever one is picked, up and down swap which.
        this.canvas.tabIndex = 0;
        this.canvas.setAttribute("role", "application");
        this.canvas.setAttribute("aria-label", "A night you can move. Arrow keys move bedtime and the alarm; C drops a coffee.");
        this.canvas.addEventListener("focus", () => { this.dirty = true; });
        this.canvas.addEventListener("blur", () => { this.dirty = true; });
        this.canvas.addEventListener("keydown", (e) => {
            const quarter = 0.25;
            let handled = true;
            switch (e.key) {
                case "ArrowUp":
                case "ArrowDown":
                    this.picked = this.picked === "bed" ? "alarm" : "bed";
                    break;
                case "ArrowLeft":
                case "ArrowRight": {
                    const by = e.key === "ArrowLeft" ? -quarter : quarter;
                    if (this.picked === "bed") {
                        this.bed.to(Math.max(START + 2, Math.min(this.alarm.target - 1, this.bed.target + by)));
                    }
                    else {
                        this.alarm.to(Math.max(this.bed.target + 1, Math.min(END - 1, this.alarm.target + by)));
                    }
                    this.run();
                    break;
                }
                case "c":
                case "C": {
                    // A coffee at eight in the evening, the one that costs you the most.
                    this.drop(20);
                    break;
                }
                default:
                    handled = false;
            }
            if (handled) {
                this.dirty = true;
                e.preventDefault();
            }
        });
    }
    run() {
        this.result = simulateNight({
            sleeper: typicalSleeper,
            start: START,
            end: END,
            pressureAtStart: 0.2,
            opportunities: [{ toBed: this.bed.target, alarm: this.alarm.target, useAlarm: true }],
            caffeine: this.coffees.map((at) => ({ at, mg: 95 })),
            seed: 9,
        });
        this.dirty = true;
        this.updateReadout();
    }
    updateReadout() {
        if (!this.readout)
            return;
        const r = this.result;
        const s = r.sleeps[0];
        const cells = this.readout.querySelectorAll("[data-value]");
        const values = [
            [`${Math.floor(r.totalSleep)}h ${Math.round((r.totalSleep % 1) * 60)}m`, "asleep"],
            [`${Math.round(r.deep * 60)}m`, "deep"],
            [`${Math.round(r.rem * 60)}m`, "dreaming"],
            [s ? `${Math.round(s.latency)}m` : "-", "to drop off"],
        ];
        cells.forEach((cell, i) => {
            const v = values[i];
            if (!v)
                return;
            const num = cell.querySelector("[data-num]");
            if (num)
                num.textContent = v[0];
        });
    }
    frame() {
        const moved = !this.bed.settled || !this.alarm.settled;
        this.bed.step();
        this.alarm.step();
        if (this.dirty || moved) {
            this.draw();
            this.dirty = false;
        }
        requestAnimationFrame(() => this.frame());
    }
    draw() {
        const ctx = this.ctx;
        grid(ctx, this.w, this.h);
        const top = 26;
        const rowH = (this.h - 92) / ROWS.length;
        // Stage lanes, each with its own pen.
        ROWS.forEach((stage, i) => {
            const y = top + i * rowH;
            ctx.fillStyle = "rgba(255,255,255,0.016)";
            ctx.fillRect(this.plotX, y, this.plotW, rowH - 3);
            label(ctx, stage === "rem" ? "dream" : stage, 4, y + rowH / 2 + 3, PENS[stage], 10);
        });
        // The pen trace: one step per minute, drawn as a staircase.
        ctx.lineWidth = 2;
        ctx.lineJoin = "round";
        ctx.strokeStyle = INK;
        ctx.beginPath();
        let first = true;
        let prevY = 0;
        for (const m of this.result.minutes) {
            const x = this.xOf(m.t);
            const y = top + ROWS.indexOf(m.stage) * rowH + rowH / 2 - 1.5;
            if (first) {
                ctx.moveTo(x, y);
                first = false;
            }
            else {
                if (y !== prevY)
                    ctx.lineTo(x, prevY);
                ctx.lineTo(x, y);
            }
            prevY = y;
        }
        ctx.stroke();
        // Colour the time actually spent in each stage, so the shape of the night
        // reads at a glance.
        for (const m of this.result.minutes) {
            if (m.stage === "awake")
                continue;
            const x = this.xOf(m.t);
            const y = top + ROWS.indexOf(m.stage) * rowH;
            ctx.fillStyle = PENS[m.stage];
            ctx.globalAlpha = 0.5;
            ctx.fillRect(x, y, Math.max(1, this.plotW / ((END - START) * 60) + 0.5), rowH - 3);
            ctx.globalAlpha = 1;
        }
        // Sleep pressure, drawn over the top as a second pen.
        ctx.strokeStyle = "rgba(230,238,245,0.3)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        this.result.minutes.forEach((m, i) => {
            const x = this.xOf(m.t);
            const y = top + (1 - m.pressure) * (this.h - 92);
            if (i === 0)
                ctx.moveTo(x, y);
            else
                ctx.lineTo(x, y);
        });
        ctx.stroke();
        if (this.note) {
            ctx.textAlign = "left";
            label(ctx, this.note, this.plotX, 14, PENS.awake, 11);
        }
        // Coffees.
        for (const c of this.coffees) {
            const x = this.xOf(c);
            ctx.strokeStyle = PENS.awake;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x, top);
            ctx.lineTo(x, this.h - 60);
            ctx.stroke();
            ctx.fillStyle = PENS.awake;
            ctx.beginPath();
            ctx.arc(x, top - 7, 5, 0, Math.PI * 2);
            ctx.fill();
        }
        // The hour strip, and the two handles.
        const base = this.h - 44;
        ctx.strokeStyle = "rgba(128,170,200,0.3)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(this.plotX, base);
        ctx.lineTo(this.plotX + this.plotW, base);
        ctx.stroke();
        for (let t = Math.ceil(START); t <= END; t += 2) {
            const x = this.xOf(t);
            const h = hourOfDay(t);
            ctx.beginPath();
            ctx.moveTo(x, base - 4);
            ctx.lineTo(x, base);
            ctx.stroke();
            if (t % 4 === 0) {
                ctx.textAlign = "center";
                label(ctx, h === 0 ? "12a" : h === 12 ? "12p" : h > 12 ? `${h - 12}p` : `${h}a`, x, base + 14, DIM, 10);
                ctx.textAlign = "left";
            }
        }
        // Night shading, so the dark hours read as dark.
        const nightFrom = this.xOf(22);
        const nightTo = this.xOf(30);
        ctx.fillStyle = "rgba(62,155,212,0.07)";
        ctx.fillRect(nightFrom, top - 14, nightTo - nightFrom, this.h - 92 + 14);
        const keyed = document.activeElement === this.canvas;
        this.handle(this.bed.value, "bed", base, keyed && this.picked === "bed");
        this.handle(this.alarm.value, "up", base, keyed && this.picked === "alarm");
    }
    handle(t, name, base, held = false) {
        const ctx = this.ctx;
        const x = this.xOf(t);
        if (held) {
            // The keyboard is holding this one, so it says so.
            ctx.strokeStyle = PENS.deep;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x - 30, base + 2, 60, 32, 15);
            ctx.stroke();
        }
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.roundRect(x - 26, base + 6, 52, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#0B1520";
        ctx.font = '600 10px ui-monospace, "SFMono-Regular", Menlo, monospace';
        ctx.textAlign = "center";
        ctx.fillText(clockLabel(t).replace(" ", ""), x, base + 21);
        ctx.textAlign = "left";
        label(ctx, name, x - 26, base + 42, DIM, 10);
    }
    /** Put the night back to a normal one. */
    reset() {
        this.bed.set(23);
        this.alarm.set(31);
        this.coffees = [];
        this.run();
    }
    /** Wreck it: late to bed, early up, coffee at ten. */
    wreck() {
        if (reducedMotion()) {
            this.bed.set(26.5);
            this.alarm.set(30);
        }
        else {
            this.bed.to(26.5);
            this.alarm.to(30);
        }
        this.coffees = [22];
        this.run();
    }
}
