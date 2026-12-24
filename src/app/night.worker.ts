/** The night, run off the page's thread. One message in, pictures out. */
import { night } from "./nightrun.js";

interface Ask {
  cells: Uint8Array[];
  seed: number;
  cycles: number;
  remPerCycle: number;
  every: number;
}

self.addEventListener("message", (ev: MessageEvent<Ask>) => {
  for (const snapshot of night(ev.data)) {
    (self as unknown as Worker).postMessage(snapshot);
  }
});
