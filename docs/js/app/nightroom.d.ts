export declare class NightRoom {
    private canvas;
    private ctx;
    private w;
    private h;
    private bed;
    private alarm;
    private coffees;
    /** A line the pen writes when a tap could not do anything, and when. */
    private note;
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
    /**
     * Put a coffee down, or say why it would not matter. Caffeine in this model
     * works on falling asleep, so a cup drunk after lights out would change
     * nothing: rather than let the tap do nothing, the chart says so.
     */
    private drop;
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
