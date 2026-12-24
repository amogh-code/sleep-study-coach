export declare class Hero {
    private doodles;
    /** The shape of the night: the same list the worker is sleeping through. */
    private beats;
    private truth;
    private snapshots;
    /** Kept so the night can be stopped if the room is ever taken down. */
    private run;
    private handle;
    private dragging;
    private dirty;
    private canvas;
    private ctx;
    private width;
    private height;
    private trackTop;
    private onProgress?;
    constructor(canvas: HTMLCanvasElement, onProgress?: (score: number) => void);
    start(): Promise<void>;
    private resize;
    private bind;
    /** Stop the night, for anyone taking this room off the page. */
    stop(): void;
    private shownSnapshot;
    private frame;
    private draw;
}
