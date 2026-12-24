/** The front page: three moving pictures, and one guess that runs for real. */
import { LoopStrip } from "./loops.js";
import { Guess } from "./guess.js";
function $(id) {
    return document.getElementById(id);
}
async function main() {
    new LoopStrip(document).start();
    const canvas = $("guess-canvas");
    const input = $("guess-input");
    const value = $("guess-value");
    const button = $("guess-go");
    const answer = $("guess-answer");
    if (!canvas || !input || !button)
        return;
    const guess = new Guess(canvas, () => {
        /* the running score is drawn on the canvas itself */
    });
    input.addEventListener("input", () => {
        if (value)
            value.textContent = `${input.value}%`;
    });
    button.addEventListener("click", () => {
        if (guess.over) {
            window.location.href = "play.html";
            return;
        }
        const said = Number(input.value);
        button.disabled = true;
        button.textContent = "the night is running";
        input.disabled = true;
        guess.run();
        const watch = window.setInterval(() => {
            if (!guess.over)
                return;
            window.clearInterval(watch);
            const got = guess.answer;
            const off = Math.abs(got - said);
            if (answer) {
                answer.hidden = false;
                answer.innerHTML =
                    `<strong>${got}%</strong> came back. You said ${said}%` +
                        (off <= 5 ? ", which is close." : off < 25 ? "." : ", which is a long way out.") +
                        ` Nothing was added to the network. The night only took things away.`;
            }
            button.disabled = false;
            button.textContent = "Now do it yourself";
        }, 120);
    });
    try {
        await guess.start();
    }
    catch {
        if (answer) {
            answer.hidden = false;
            answer.textContent = "The drawings did not load, so the guess cannot run. The laboratory itself still works.";
        }
        button.disabled = true;
    }
}
void main();
