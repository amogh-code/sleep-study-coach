export declare class Compare {
    private canvas;
    private ctx;
    private w;
    private h;
    private rows;
    private seed;
    private moving;
    constructor(canvas: HTMLCanvasElement);
    private brief;
    /** Run the three plans and set the bars going. */
    run(): void;
    start(): void;
    /** Deal a different exam week: a new seed for the night simulation. */
    deal(): void;
    private animate;
    private resize;
    private draw;
}
