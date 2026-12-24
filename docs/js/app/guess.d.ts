export declare class Guess {
    private canvas;
    private ctx;
    private w;
    private h;
    private doodles;
    private truth;
    private guesses;
    private beats;
    private done;
    private score;
    private running;
    private finished;
    private going;
    private onScore;
    constructor(canvas: HTMLCanvasElement, onScore: (score: number) => void);
    start(): Promise<void>;
    /** Let the night run. The work happens off this thread; we just draw. */
    go(): void;
    /** Stop the night early, if the page goes away before it ends. */
    stop(): void;
    get answer(): number;
    get over(): boolean;
    private resize;
    private draw;
}
