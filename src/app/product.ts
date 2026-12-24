/** The product page: the problem, scored live by the project's own simulator. */
import { Compare } from "./compare.js";

const canvas = document.getElementById("compare-canvas") as HTMLCanvasElement | null;
const deal = document.getElementById("compare-deal") as HTMLButtonElement | null;
if (canvas) {
  const compare = new Compare(canvas);
  compare.start();
  deal?.addEventListener("click", () => compare.deal());
}
