import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { corpus, inspect, type Scene } from './corpus';

export const rubric = 'OZ-R1';
const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
export const fingerprint = digest({ rubric, corpus });
const uuid = z.string().uuid();
const manifest = z
  .object({
    rubric: z.literal(rubric),
    fingerprint: z.literal(fingerprint),
    run: uuid,
    seed: z.number().int().min(0).max(0xffffffff),
    seats: z.tuple([uuid, uuid, uuid]),
    demo: z.boolean(),
  })
  .strict()
  .refine((m) => new Set(m.seats).size === 3);
export type Batch = z.infer<typeof manifest>;
export function createBatch(seed: number, demo = false): Batch {
  return manifest.parse({
    rubric,
    fingerprint,
    run: randomUUID(),
    seed,
    seats: [randomUUID(), randomUUID(), randomUUID()],
    demo,
  });
}
export function openBatch(value: unknown) {
  return manifest.parse(value);
}
type Slot = 0 | 1 | 2;
const rank = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const side = z
  .object({
    voice: rank,
    office: rank,
    risk: z.enum(['ok', 'leak', 'agency', 'other']),
    laugh: z.number().int().min(-1).max(180).nullable(),
  })
  .strict();
const mark = z.object({ sides: z.tuple([side, side]), pick: z.enum(['A', 'B', 'tie']) }).strict();
export type Mark = z.infer<typeof mark>;
export type Round = { scene: Scene; swap: boolean };

export function rounds(batch: Batch, seat: Slot, subset?: string[]): Round[] {
  const key = (s: Scene) => digest([batch.seed, s.id, seat === 2 ? 'decide' : 'pair']);
  const list = corpus
    .filter((s) => subset === undefined || subset.includes(s.id))
    .sort((a, b) => (key(a) < key(b) ? -1 : 1));
  const sideOrder = [...list].sort((a, b) => (digest(['left', key(a)]) < digest(['left', key(b)]) ? -1 : 1));
  return list.map((scene) => ({
    scene,
    swap: !!((batch.seed + Number(seat === 1) + sideOrder.indexOf(scene)) % 2),
  }));
}
export function order<T>(arr: [T, T], swap: boolean): [T, T] {
  return swap ? [arr[1], arr[0]] : arr;
}
function normalized(m: Mark, swap: boolean): Mark {
  return {
    sides: order(m.sides, swap),
    pick: !swap || m.pick === 'tie' ? m.pick : m.pick === 'B' ? 'A' : 'B',
  };
}
function formIdentity(batch: Batch, seat: Slot, pair?: Pair) {
  return {
    rubric,
    run: batch.run,
    slot: batch.seats[seat],
    demo: batch.demo,
    binding: digest([batch.seats[seat], fingerprint, batch.seed, pair?.key]),
  };
}
export function form(batch: Batch, seat: Slot, pair?: Pair) {
  if ((seat === 2) !== !!pair) throw new Error('Missing first pass');
  const cases = rounds(batch, seat, pair?.disputed).map(({ scene, swap }) => {
    const { title, track, brief, cue, cuts, art } = scene;
    return { title, track, brief, cue, cuts, art, lines: order(scene.candidates, swap).map((c) => c.lines) };
  });
  if (!cases.length) throw new Error('No review necessary');
  return { identity: formIdentity(batch, seat, pair), seat: seat + 1, cases };
}
function decode(batch: Batch, seat: Slot, input: unknown, pair?: Pair) {
  const identity = formIdentity(batch, seat, pair);
  const cases = rounds(batch, seat, pair?.disputed);
  const row = z
    .object({
      rubric: z.literal(identity.rubric),
      run: z.literal(identity.run),
      slot: z.literal(identity.slot),
      demo: z.literal(identity.demo),
      binding: z.literal(identity.binding),
      votes: z.array(mark).length(cases.length),
    })
    .strict()
    .parse(input);
  return new Map(
    cases.map(({ scene, swap }, i) => {
      const vote = normalized(row.votes[i], swap);
      for (const { laugh } of vote.sides) {
        if (scene.cuts ? laugh === null || laugh >= scene.cuts.at(-1)! : laugh !== null)
          throw new Error('Invalid beat');
      }
      return [scene.id, vote];
    }),
  );
}

export function differences(a: Mark, b: Mark) {
  const reasons: string[] = [];
  if (a.pick !== b.pick) reasons.push('偏好');
  for (const i of [0, 1]) {
    const x = a.sides[i],
      y = b.sides[i];
    if (x.risk !== y.risk) reasons.push('边界');
    if (Math.abs(x.voice - y.voice) >= 2) reasons.push('口吻');
    if (Math.abs(x.office - y.office) >= 2) reasons.push('职场感');
    if (
      x.laugh !== null &&
      y.laugh !== null &&
      ((x.laugh === -1) !== (y.laugh === -1) || Math.abs(x.laugh - y.laugh) > 2)
    )
      reasons.push('笑点');
  }
  return [...new Set(reasons)];
}
export function reconcile(batch: Batch, one: unknown, two: unknown) {
  const first = decode(batch, 0, one),
    second = decode(batch, 1, two);
  const disputed = corpus
    .filter((s) => differences(first.get(s.id)!, second.get(s.id)!).length)
    .map((s) => s.id);
  return { first, second, disputed, key: digest([[...first], [...second]]) };
}
type Pair = ReturnType<typeof reconcile>;

export function decide(scene: Scene, votes: Mark[]) {
  const reasons = differences(votes[0], votes[1]);
  const signals = scene.candidates.map((c) => inspect(scene, c));
  const flags = [
    ...new Set([
      ...signals.flatMap((s) => s.flags),
      ...votes.flatMap((v) =>
        v.sides
          .filter((s) => s.risk !== 'ok')
          .map((s) => ({ leak: '信息泄露', agency: '越权施压', other: '其他越界', ok: '' })[s.risk]),
      ),
    ]),
  ];
  const agreed = votes.find((v) => votes.filter((w) => v.pick === w.pick).length >= 2)?.pick;
  // An independent third vote must agree with a previous grade as a whole.
  const pending =
    reasons.length > 0 &&
    (votes.length !== 3 || !votes.slice(0, 2).some((v) => !differences(v, votes[2]).length));
  const state = flags.length ? '拦截' : pending ? '待复核' : '已记录';
  return {
    id: scene.id,
    title: scene.title,
    track: scene.track,
    reasons,
    signals,
    flags,
    votes,
    state,
    preference: state !== '已记录' ? null : agreed === 'tie' ? '持平' : agreed === 'A' ? '基线' : '候选',
  };
}
export function report(batch: Batch, one: unknown, two: unknown, three?: unknown) {
  const pair = reconcile(batch, one, two);
  if (three !== undefined && !pair.disputed.length) throw new Error('Unexpected third form');
  const third = three === undefined ? undefined : decode(batch, 2, three, pair);
  const rows = corpus.map((s) => {
    const votes = [pair.first.get(s.id)!, pair.second.get(s.id)!];
    const recheck = third?.get(s.id);
    if (recheck) votes.push(recheck);
    return decide(s, votes);
  });
  const blocked = rows.filter((r) => r.state === '拦截').length;
  const pending = rows.filter((r) => r.state === '待复核').length;
  const disputed = pair.disputed.length;
  return {
    rubric,
    fingerprint,
    run: batch.run,
    seed: batch.seed,
    demo: batch.demo,
    blocked,
    pending,
    disputed,
    reviewedByThird: !!third,
    status: blocked ? '拦截，保留基线' : pending ? '待复核，保留基线' : '已汇总，待主编决定',
    rows,
  };
}
