type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
export interface Picture {
    caption: string;
    paint: Painter;
    /** Seconds for one turn of the loop. */
    period: number;
}
export declare const PICTURES: Picture[];
/**
 * Runs the pictures on every canvas marked with data-loop inside a root.
 * Still pictures when the reader asked for less motion.
 */
export declare class LoopStrip {
    private canvases;
    private contexts;
    private raf;
    private started;
    private stopped;
    private root;
    private tall;
    constructor(root: ParentNode, tall?: number);
    start(): void;
    stop(): void;
    private resize;
    private frame;
}
export {};
