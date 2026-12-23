/** Drawing helpers. Everything on this page is drawn on chart paper. */
import { type Pattern } from "../engine/dream.js";
export declare const PENS: {
    readonly awake: "#C9B955";
    readonly light: "#3FA88A";
    readonly deep: "#3E9BD4";
    readonly rem: "#C96BD6";
};
export declare const INK = "#E6EEF5";
export declare const DIM = "#8498A8";
export declare const PAPER = "#0B1520";
export declare const PANEL = "#122230";
/** Set a canvas up for the device's pixel density and return its context. */
export declare function fit(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): CanvasRenderingContext2D;
/** The graph paper everything is drawn on. */
export declare function grid(ctx: CanvasRenderingContext2D, w: number, h: number, step?: number): void;
/**
 * Draw one of the network's pictures.
 *
 * `against` lets a guess be scored as it is drawn: cells the network got
 * right are inked, cells it invented are drawn faintly, so a bad guess looks
 * like static and a good one looks like the original.
 */
export declare function pattern(ctx: CanvasRenderingContext2D, p: Pattern, x: number, y: number, size: number, colour: string, against?: Pattern, hiddenFrom?: number): void;
/** Small instrument label. */
export declare function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, colour?: string, size?: number): void;
/** A rounded bar, the one mark shape this page uses for quantities. */
export declare function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, radius?: number): void;
