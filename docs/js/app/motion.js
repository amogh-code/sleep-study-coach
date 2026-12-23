/** Weight. Nothing on this page snaps; everything lags, overshoots, settles. */
export function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
/** A critically-ish damped spring on one number. */
export class Spring {
    value;
    target;
    velocity = 0;
    stiffness;
    damping;
    constructor(start = 0, stiffness = 0.16, damping = 0.75) {
        this.value = start;
        this.target = start;
        this.stiffness = stiffness;
        this.damping = damping;
    }
    to(target) {
        this.target = target;
        if (reducedMotion()) {
            this.value = target;
            this.velocity = 0;
        }
    }
    set(value) {
        this.value = value;
        this.target = value;
        this.velocity = 0;
    }
    step() {
        if (reducedMotion()) {
            this.value = this.target;
            return this.value;
        }
        this.velocity += (this.target - this.value) * this.stiffness;
        this.velocity *= this.damping;
        this.value += this.velocity;
        return this.value;
    }
    get settled() {
        return Math.abs(this.target - this.value) < 0.0015 && Math.abs(this.velocity) < 0.0015;
    }
}
