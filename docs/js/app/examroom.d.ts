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
    private tap;
    private score;
    /** Reveal the coach's own plan on the board. */
    revealCoach(): void;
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
