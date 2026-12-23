export declare class ExamRoom {
    private canvas;
    private ctx;
    private w;
    private h;
    private blocks;
    private coach;
    private showCoach;
    private yours;
    private scoreSpring;
    private coachSpring;
    private dirty;
    private sleepBonus;
    /** Where the keyboard is standing on the board, or null for nowhere. */
    private cursor;
    private onChange?;
    constructor(canvas: HTMLCanvasElement, onChange?: (yours: number, coach: number, bonus: number) => void);
    private brief;
    start(): void;
    private resize;
    private get gridX();
    private get gridW();
    private get colW();
    private get rows();
    private get rowH();
    private cellOf;
    /** On a laptop the board is walked with the arrows and filled with Enter. */
    private bindKeys;
    /** Put an hour here, or take it away again. */
    private toggle;
    /** How many of the six hours are on the board. */
    get placed(): number;
    private tap;
    private score;
    /** Reveal the coach's own plan on the board. */
    revealCoach(): void;
    /** The same button puts the coach's plan away again. */
    toggleCoach(): boolean;
    /** Put the coach's plan on the board as yours, so it can be edited. */
    takeCoachPlan(): void;
    clear(): void;
    /** Change how much a night is worth and replan. */
    setSleepBonus(bonus: number): void;
    /** What an all-nighter and an even spread score, for the same six hours. */
    references(): Record<string, number>;
    private frame;
    private draw;
}
