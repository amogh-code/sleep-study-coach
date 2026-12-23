/** Wiring. Each room runs itself; this only starts them and moves the dials. */
import { Hero } from "./hero.js";
import { NightRoom } from "./nightroom.js";
import { ExamRoom } from "./examroom.js";
function $(id) {
    return document.getElementById(id);
}
function press(el, fn) {
    if (!el)
        return;
    el.addEventListener("click", (e) => {
        e.preventDefault();
        fn();
    });
}
async function main() {
    const heroCanvas = $("hero-canvas");
    const heroScore = $("hero-score");
    if (heroCanvas) {
        const hero = new Hero(heroCanvas, (score) => {
            if (!heroScore)
                return;
            const pct = Math.round(Math.max(0, score) * 100);
            heroScore.textContent = String(pct);
            heroScore.parentElement?.classList.toggle("is-good", score > 0.6);
        });
        await hero.start();
    }
    const nightCanvas = $("night-canvas");
    if (nightCanvas) {
        const night = new NightRoom(nightCanvas, $("night-readout"));
        night.start();
        press($("night-wreck"), () => night.wreck());
        press($("night-reset"), () => night.reset());
    }
    const examCanvas = $("exam-canvas");
    if (examCanvas) {
        const gap = $("exam-gap");
        const exam = new ExamRoom(examCanvas, (yours, coach) => {
            if (!gap)
                return;
            if (!coach) {
                gap.textContent = "";
                return;
            }
            const diff = Math.round((coach - yours) * 100);
            gap.textContent = diff > 0 ? `the coach is ${diff} points ahead` : diff < 0 ? `you are ${-diff} points ahead` : "dead level";
        });
        exam.start();
        press($("exam-coach"), () => exam.revealCoach());
        press($("exam-take"), () => exam.takeCoachPlan());
        press($("exam-clear"), () => exam.clear());
        const bonus = $("exam-bonus");
        const bonusOut = $("exam-bonus-value");
        bonus?.addEventListener("input", () => {
            const v = Number(bonus.value) / 100;
            if (bonusOut)
                bonusOut.textContent = v <= 1.001 ? "nothing" : `${Math.round((v - 1) * 100)}% stronger`;
            exam.setSleepBonus(v);
        });
    }
}
main();
