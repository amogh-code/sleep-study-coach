export interface Doodle {
    word: string;
    cells: Uint8Array;
}
export declare function loadDoodles(url?: string): Promise<Doodle[]>;
