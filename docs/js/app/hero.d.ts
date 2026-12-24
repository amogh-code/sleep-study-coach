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
    private snapshot;
    private resize;
    private bind;
    /**
     * Sleep the network forward, one beat a frame.
     *
     * A single beat of this network costs about as long as a whole frame, so
     * running four of them to keep up with a fast drag dropped the page to 25
     * frames a second. Instead the night runs on quietly from the moment the
     * page opens, a beat at a time, and the handle plays back whatever has been
     * computed. By the time anyone has read the sentence above it, the whole
     * night is ready and dragging is instant.
     */
    private advance;
    private shownSnapshot;
    private frame;
    private draw;
}
