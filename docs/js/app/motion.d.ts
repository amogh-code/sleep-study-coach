/** Weight. Nothing on this page snaps; everything lags, overshoots, settles. */
export declare function reducedMotion(): boolean;
/** A critically-ish damped spring on one number. */
export declare class Spring {
    value: number;
    target: number;
    private velocity;
    private stiffness;
    private damping;
    constructor(start?: number, stiffness?: number, damping?: number);
    to(target: number): void;
    set(value: number): void;
    step(): number;
    get settled(): boolean;
}
