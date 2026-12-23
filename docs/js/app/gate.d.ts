export declare class Gate {
    private root;
    private canvases;
    private contexts;
    private raf;
    private started;
    private closed;
    private onOpen;
    constructor(root: HTMLElement, onOpen: () => void);
    start(): void;
    private resize;
    private frame;
    /** Let them in. */
    open(): void;
}
/** The captions, so the page and the pictures cannot drift apart. */
export declare const GATE_CAPTIONS: string[];
