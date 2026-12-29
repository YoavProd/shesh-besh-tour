/**
 * Spreads a 2-ply search over several workers. The first worker answers every request (it keeps the
 * remembered scores). When it needs a 2-ply node it hasn't got, it replies with the node instead; the
 * node's 21 rolls are then shared out to all workers and handed back to it. Sums are taken in the same
 * order either way, so the numbers are identical to a single worker's.
 */
import { answer } from './answer';
import { computeRoll, plan, ROLL_COUNT, SearchNode, supply, Term } from './gnubg';

/** Worker side: handle one message and return the reply. */
export function work(m: any) {
  try {
    if (m.node) return { job: m.job, term: computeRoll(m.node, m.roll) };
    for (const [key, terms] of m.terms ?? []) supply(key, terms);
    if (!m.split) return { id: m.id, result: answer(m) };
    return { id: m.id, ...plan(() => answer(m)) };
  } catch (err) {
    return { id: m.id, job: m.job, error: String(err) };
  }
}

export interface EngineWorker {
  postMessage(m: unknown): void;
  onmessage: ((e: { data: any }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}

interface Job {
  node: SearchNode;
  roll: number;
  done(term: Term | null): void;
}

/** Page side. `workers` must already have their nets. Returns `ask`, which resolves to null on failure. */
export function createPool(workers: EngineWorker[]) {
  let seq = 0;
  let split = workers.length > 1;
  const requests = new Map<number, (reply: any) => void>();
  const queue: Job[] = [];
  const running = new Map<EngineWorker, Job>();
  const live = [...workers];

  const feed = () => {
    for (const w of live) {
      if (running.has(w)) continue;
      const job = queue.shift();
      if (!job) return;
      running.set(w, job);
      w.postMessage({ job: 1, node: job.node, roll: job.roll });
    }
  };

  for (const w of workers) {
    w.onmessage = ({ data }) => {
      if (data.job !== undefined) {
        const job = running.get(w);
        running.delete(w);
        job?.done(data.term ?? null);
        feed();
      } else {
        requests.get(data.id)?.(data);
        requests.delete(data.id);
      }
    };
    // A helper that can't run (out of memory, blocked) is dropped and its roll goes to another worker.
    w.onerror = () => {
      if (w === workers[0]) return;
      const job = running.get(w);
      running.delete(w);
      live.splice(live.indexOf(w), 1);
      split = live.length > 1;
      if (job) queue.unshift(job);
      feed();
    };
  }

  const primary = (m: object) =>
    new Promise<any>((res) => {
      requests.set(++seq, res);
      workers[0].postMessage({ ...m, id: seq });
    });

  /** All rolls of one node, or null if any failed. */
  const rolls = (node: SearchNode) =>
    Promise.all(
      Array.from({ length: ROLL_COUNT }, (_, roll) => new Promise<Term | null>((done) => queue.push({ node, roll, done }))),
    ).then((terms) => (terms.every(Boolean) ? (terms as Term[]) : null));

  return async function ask<T>(msg: object): Promise<T | null> {
    let terms: [string, Term[]][] = [];
    // Two rounds are the most any request needs (the ranked list scores a few more plays after ranking).
    for (let round = 0; ; round++) {
      const reply = await primary({ ...msg, terms, split: split && round < 4 });
      if (!reply.need) return (reply.result as T) ?? null;
      const all = (reply.need as SearchNode[]).map(rolls);
      feed();
      const got = await Promise.all(all);
      terms = (reply.need as SearchNode[]).flatMap((n, i) => (got[i] ? [[n.key, got[i]!] as [string, Term[]]] : []));
      if (terms.length < reply.need.length) round = 4; // something failed: let the first worker do it alone
    }
  };
}
