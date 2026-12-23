/**
 * The drawings.
 *
 * A hundred sketches from Quick, Draw!, Google's open set of fifty million
 * drawings made by people in a browser game. They are packed one bit per cell
 * so the whole set is under thirty kilobytes and the page can start with real
 * human handwriting in it rather than shapes generated to look like it.
 */
import { SIDE } from "../engine/dream.js";

export interface Doodle {
  word: string;
  cells: Uint8Array;
}

let cache: Doodle[] | null = null;

export async function loadDoodles(url = "data/doodles.json"): Promise<Doodle[]> {
  if (cache) return cache;
  const res = await fetch(url);
  const data = (await res.json()) as { doodles: Array<{ word: string; bits: string }> };
  cache = data.doodles.map((d) => ({ word: d.word, cells: unpack(d.bits) }));
  return cache;
}

function unpack(base64: string): Uint8Array {
  const raw = atob(base64);
  const cells = new Uint8Array(SIDE * SIDE);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = (raw.charCodeAt(i >> 3) >> (i & 7)) & 1;
  }
  return cells;
}
