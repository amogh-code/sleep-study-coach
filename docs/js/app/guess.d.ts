export declare class Guess {
    private canvas;
    private ctx;
    private w;
    private h;
    private net;
    private doodles;
    private truth;
    private guesses;
    private scores;
    private beats;
    private done;
    private score;
    private running;
    private finished;
    private onScore;
    constructor(canvas: HTMLCanvasElement, onScore: (score: number) => void);
    start(): Promise<void>;
    /**
     * Ask the network what it thinks some of the drawings look like now.
     * Reading one back means settling the whole network, so only a couple are
     * read per update; the rest keep their last picture until their turn.
     */
    private read;
    /** Let the night run, beat by beat, drawing as it goes. */
    run(): void;
    get answer(): number;
    get over(): boolean;
    private resize;
    private draw;
}
