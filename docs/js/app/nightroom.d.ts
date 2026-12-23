export declare class NightRoom {
    private canvas;
    private ctx;
    private w;
    private h;
    private bed;
    private alarm;
    private coffees;
    private result;
    private dragging;
    /** Which tab the keyboard is holding. */
    private picked;
    private dirty;
    private readout;
    constructor(canvas: HTMLCanvasElement, readout: HTMLElement | null);
    start(): void;
    private resize;
    private get plotX();
    private get plotW();
    private xOf;
    private tOf;
    private bind;
    private run;
    private updateReadout;
    private frame;
    private draw;
    private handle;
    /** Put the night back to a normal one. */
    reset(): void;
    /** Wreck it: late to bed, early up, coffee at ten. */
    wreck(): void;
}
