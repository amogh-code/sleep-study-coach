/** Wiring. Each room runs itself; this only starts them and moves the dials. */
import { Hero } from "./hero.js";
import { NightRoom } from "./nightroom.js";
import { ExamRoom } from "./examroom.js";
import { Gate } from "./gate.js";

function $(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function press(el: Element | null, fn: () => void): void {
  if (!el) return;
  el.addEventListener("click", (e) => {
    e.preventDefault();
    fn();
  });
}

/**
 * The brain. It needs the drawings before it can do anything, so the stage
 * says so while they come, and says so plainly if they never do.
 */
async function startHero(): Promise<void> {
  const canvas = $("hero-canvas") as HTMLCanvasElement | null;
  if (!canvas) return;
  const loading = $("hero-loading");
  const error = $("hero-error");
  const score = $("hero-score");

  const hero = new Hero(canvas, (value) => {
    if (!score) return;
    const pct = Math.round(Math.max(0, value) * 100);
    score.textContent = String(pct);
    score.parentElement?.classList.toggle("is-good", value > 0.6);
  });

  const attempt = async (): Promise<void> => {
    if (error) error.hidden = true;
    if (loading) loading.hidden = false;
    try {
      await hero.start();
      if (loading) loading.hidden = true;
    } catch {
      if (loading) loading.hidden = true;
      if (error) error.hidden = false;
    }
  };

  press($("hero-retry"), () => void attempt());
  await attempt();
}

function startNight(): void {
  const canvas = $("night-canvas") as HTMLCanvasElement | null;
  if (!canvas) return;
  const night = new NightRoom(canvas, $("night-readout"));
  night.start();
  press($("night-wreck"), () => night.wreck());
  press($("night-reset"), () => night.reset());
}

function startExam(): void {
  const canvas = $("exam-canvas") as HTMLCanvasElement | null;
  if (!canvas) return;
  const gap = $("exam-gap");
  const clear = $("exam-clear") as HTMLButtonElement | null;
  const exam = new ExamRoom(canvas, (yours, coach) => {
    if (clear) clear.disabled = exam.placed === 0;
    if (!gap) return;
    if (!coach) {
      gap.textContent = "";
      return;
    }
    const diff = Math.round((coach - yours) * 100);
    gap.textContent = diff > 0 ? `the coach is ${diff} points ahead` : diff < 0 ? `you are ${-diff} points ahead` : "dead level";
  });
  exam.start();
  const coachButton = $("exam-coach");
  press(coachButton, () => {
    const shown = exam.toggleCoach();
    if (coachButton) coachButton.textContent = shown ? "Hide the coach's plan" : "Show me the coach's plan";
  });
  press($("exam-take"), () => {
    exam.takeCoachPlan();
    if (coachButton) coachButton.textContent = "Hide the coach's plan";
  });
  press(clear, () => exam.clear());
  if (clear) clear.disabled = true;
  const bonus = $("exam-bonus") as HTMLInputElement | null;
  const bonusOut = $("exam-bonus-value");
  bonus?.addEventListener("input", () => {
    const v = Number(bonus.value) / 100;
    if (bonusOut) bonusOut.textContent = v <= 1.001 ? "nothing" : `${Math.round((v - 1) * 100)}% stronger`;
    exam.setSleepBonus(v);
  });
}

function main(): void {
  // The rooms load behind the first screen, so Start never waits on a fetch.
  const rooms = startHero().then(() => {
    startNight();
    startExam();
  });

  const gate = $("gate");
  if (!gate) {
    void rooms;
    return;
  }

  new Gate(gate, () => {
    document.getElementById("top")?.scrollIntoView({ block: "start" });
  }).start();
}

main();
