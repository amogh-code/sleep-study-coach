export declare class Hero {
    private net;
    private doodles;
    private beats;
    private snapshots;
    private done;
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
    /** Where the pulled handle sits, 0 at dusk and 1 at dawn. */
    private get target();
    private snapshot;
    private resize;
    private bind;
    /** Run the network forward until it has slept as far as the handle asks. */
    private advance;
    private shownSnapshot;
    private frame;
    private draw;
}
