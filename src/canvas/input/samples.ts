/** What SampleFilter reads from a pointer event (a PointerEvent satisfies it). */
export interface Sample {
  timeStamp: number;
  clientX: number;
  clientY: number;
  pressure: number;
}

/** How many accepted samples a repeat is compared against. */
const RECENT = 8;

/**
 * Per-stroke bookkeeping for drawing input:
 * - `fresh` drops coalesced samples already handed to the tool. iPad Safari can return the same coalesced
 *   samples from two pointermove events, and replaying them made the stroke step back and forth (A, B, A, B),
 *   which the stroke outline drew as dots and lumps. A sample older than the newest accepted one, or equal
 *   to a recent one, is a repeat.
 * - `pressure` keeps the last real Pencil pressure for the samples (as it lands or lifts) where the Pencil
 *   reports 0; before any real reading it returns 0, which the renderer fills from the nearest real sample.
 */
export class SampleFilter {
  private recent: Sample[] = [];
  private newest = -Infinity;
  private lastPressure = 0;

  reset(first?: Sample): void {
    this.recent = [];
    this.newest = -Infinity;
    this.lastPressure = 0;
    if (first) this.accept(first);
  }

  fresh<T extends Sample>(events: readonly T[]): T[] {
    const out: T[] = [];
    for (const e of events) {
      if (e.timeStamp < this.newest || this.isRecent(e)) continue;
      this.accept(e);
      out.push(e);
    }
    return out;
  }

  pressure(reported: number): number {
    if (reported > 0) this.lastPressure = reported;
    return this.lastPressure;
  }

  private isRecent(e: Sample): boolean {
    for (const r of this.recent) {
      if (r.timeStamp === e.timeStamp && r.clientX === e.clientX && r.clientY === e.clientY && r.pressure === e.pressure) return true;
    }
    return false;
  }

  private accept(e: Sample): void {
    this.newest = Math.max(this.newest, e.timeStamp);
    this.recent.push({ timeStamp: e.timeStamp, clientX: e.clientX, clientY: e.clientY, pressure: e.pressure });
    if (this.recent.length > RECENT) this.recent.shift();
  }
}
