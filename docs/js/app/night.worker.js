/** The night, run off the page's thread. One message in, pictures out. */
import { night } from "./nightrun.js";
self.addEventListener("message", (ev) => {
    for (const snapshot of night(ev.data)) {
        self.postMessage(snapshot);
    }
});
