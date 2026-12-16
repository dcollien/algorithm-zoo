// The "open" collection of nodes waiting to be expanded, as a stack, a
// queue, or a priority queue (lowest rank first, ties in insertion order).

export type Ordering = "stack" | "queue" | "pqueue";

interface Entry<T> {
  node: T;
  rank: number;
  insertion: number;
  isDeleted: boolean;
}

const isBefore = <T>(a: Entry<T>, b: Entry<T>) =>
  a.rank === b.rank ? a.insertion < b.insertion : a.rank < b.rank;

export class OpenSet<T> {
  private ordering: Ordering;
  private entries = new Map<T, Entry<T>>();
  // For a stack/queue this is in insertion order; for a priority queue
  // it's a binary heap. Deleted entries are skipped when removed.
  private items: Entry<T>[] = [];
  private head = 0;
  private insertion = 0;

  constructor(ordering: Ordering = "pqueue") {
    this.ordering = ordering;
  }

  get size() {
    return this.entries.size;
  }

  has(node: T) {
    return this.entries.has(node);
  }

  add(node: T, rank = 0) {
    this.delete(node);
    const entry = { node, rank, insertion: this.insertion++, isDeleted: false };
    this.entries.set(node, entry);
    this.items.push(entry);
    if (this.ordering === "pqueue") this.siftUp(this.items.length - 1);
  }

  delete(node: T) {
    const entry = this.entries.get(node);
    if (entry) {
      entry.isDeleted = true;
      this.entries.delete(node);
    }
  }

  remove(): T {
    for (;;) {
      const entry = this.take();
      if (entry === undefined) throw new Error("The open set is empty");
      if (!entry.isDeleted) {
        this.entries.delete(entry.node);
        return entry.node;
      }
    }
  }

  [Symbol.iterator]() {
    return this.entries.keys();
  }

  private take(): Entry<T> | undefined {
    if (this.ordering === "stack") return this.items.pop();
    if (this.ordering === "queue") {
      const entry = this.items[this.head];
      if (entry === undefined) return undefined;
      this.head++;
      if (this.head > 1024 && this.head * 2 > this.items.length) {
        this.items = this.items.slice(this.head);
        this.head = 0;
      }
      return entry;
    }

    const top = this.items[0];
    const last = this.items.pop();
    if (top !== undefined && last !== undefined && this.items.length > 0) {
      this.items[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  private siftUp(i: number) {
    const items = this.items;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!isBefore(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]];
      i = parent;
    }
  }

  private siftDown(i: number) {
    const items = this.items;
    for (;;) {
      const left = 2 * i + 1;
      const right = left + 1;
      let best = i;
      if (left < items.length && isBefore(items[left], items[best]))
        best = left;
      if (right < items.length && isBefore(items[right], items[best]))
        best = right;
      if (best === i) break;
      [items[i], items[best]] = [items[best], items[i]];
      i = best;
    }
  }
}
