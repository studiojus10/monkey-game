import { tips as tipRules, codebreaking, codeMessages as codeMessageRules, fanMail as fanMailRules, managers, accounting, accountingTraits, branches as branchRules, desk, folio, managerOffice, office as officeRules, furnitureKinds, hatColors, hats, hr, monkeyStats, petting, research, traits, typing, workday } from './config';
import { earlyShopKeys, furnishOffice, getPlay, slotCost } from './logic';
import { departmentOf } from './plays';
import { addWindow, layOutOffice, tidyDoors } from './layout';
import { branchKeys, monkeyNameFor, createInitialState, createMonkey, type CodeMessage, type Door, type FanMail, type FanSender, type GameState, type MonkeyState, type Pin, type Room, type SafeState, type TelegramState, type Stats, type WeekStats } from './state';

import { GAME_VERSION } from '../version';
import { replacedTexts, textMap } from './replacedTexts';

/**
 * The save format's version. Bump it when a field's meaning changes, and add
 * a migration below that turns a save of the old version into the new one.
 * (A new field only needs a fallback in deserialize.)
 * Version 1 was the placeholder game before Infinite Monkeys; those saves start fresh.
 * Version 2 had one chosen play (`play`) and pins as line numbers in it; it
 * loads as owning that whole play.
 */
export const SAVE_VERSION = 15;

interface SaveFile {
  version: number; // the save format (SAVE_VERSION)
  gameVersion: string; // the game that wrote it (GAME_VERSION)
  state: GameState;
}

export function serialize(state: GameState): string {
  const file: SaveFile = { version: SAVE_VERSION, gameVersion: GAME_VERSION, state };
  return JSON.stringify(file);
}

type RawState = Record<string, unknown> & { monkeys?: unknown; stored?: { hats?: Record<string, number> } };

/**
 * Migrations, by the save version they upgrade from: each turns a save's
 * state of that version into the next version's, in place. deserialize runs
 * every one from the save's version up to SAVE_VERSION, in order.
 */
export const migrations: Record<number, (s: RawState) => void> = {
  // 3 -> 4 (game 0.2.0): combo cap raises became starting-combo upgrades, and
  // monkeys' wardrobes became the player's inventory (hats not worn go there).
  3: (s) => {
    if (s.comboStartLevel === undefined) s.comboStartLevel = s.comboCapLevel;
    delete s.comboCapLevel;
    if (!Array.isArray(s.monkeys)) return;
    const stored = (s.stored ??= {}).hats ?? {};
    for (const m of s.monkeys as { hat?: unknown; hats?: unknown }[]) {
      for (const id of Array.isArray(m?.hats) ? m.hats : []) {
        if (typeof id === 'string' && id !== m.hat) stored[id] = (typeof stored[id] === 'number' ? stored[id] : 0) + 1;
      }
      if (m) delete m.hats;
    }
    s.stored.hats = stored;
  },
  // 4 -> 5 (game 0.10.1): De generatione and De natura deorum came from new
  // (public-domain) editions with other lines, so progress in them moves to
  // the new lines: written lines, pins and targets by their place in the
  // text, scenes owned or finished to the scenes that took them over.
  4: (s) => {
    const pins = (): unknown[] => [
      ...(Array.isArray(s.pinned) ? s.pinned : []),
      ...(Array.isArray(s.monkeys) ? (s.monkeys as { target?: unknown }[]).map((m) => m?.target) : []),
      s.lastLine,
      (s.stats as { longestLine?: unknown } | undefined)?.longestLine,
    ];
    for (const [id, change] of Object.entries(replacedTexts)) {
      const map = textMap(change.old, change.new);
      const completed = s.completed as Record<string, unknown> | undefined;
      if (completed && Array.isArray(completed[id])) {
        const done = new Set(completed[id] as unknown[]);
        completed[id] = Array.from({ length: map.newLines }, (_, k) => k).filter((k) => done.has(map.toOld(k)));
      }
      for (const pin of pins()) {
        const p = pin as { play?: unknown; index?: unknown } | null | undefined;
        if (p && p.play === id && Number.isInteger(p.index)) p.index = map.toNew(p.index as number);
      }
      for (const [field, every] of [['owned', false], ['scenesDone', true]] as const) {
        if (!Array.isArray(s[field])) continue;
        const had = new Set(s[field] as unknown[]);
        const kept = (s[field] as unknown[]).filter((x) => typeof x !== 'string' || !/^[^:]+:\d+\.\d+$/.test(x) || !x.startsWith(`${id}:`));
        const has = (k: string) => had.has(`${id}:${k}`);
        const took = map.scenes.filter((sc) => (every ? sc.old.every(has) : sc.old.some(has)));
        s[field] = [...kept, ...took.map((sc) => `${id}:${sc.key}`)];
      }
      const m = s.lastMilestone as { kind?: unknown; play?: unknown; act?: unknown; scene?: unknown } | null | undefined;
      if (m && m.kind === 'scene' && m.play === id) m.scene = Number((map.sceneOf(`${m.act}.${m.scene}`) ?? `${m.act}.${m.scene}`).split('.')[1]);
    }
  },
  // 5 -> 6 (game 0.11.0): a manager's two upgrades (bananas and Sentences for
  // Lines, quicker slots for Bananas) became one, so it keeps the higher of
  // its two levels.
  5: (s) => {
    if (!Array.isArray(s.monkeys)) return;
    for (const m of s.monkeys as { managerLevel?: unknown; managerSpeedLevel?: unknown }[]) {
      if (!m) continue;
      const levels = [m.managerLevel, m.managerSpeedLevel].filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
      if (levels.length > 0) m.managerLevel = Math.max(...levels);
      delete m.managerSpeedLevel;
    }
  },
  // 6 -> 7 (game 0.21.0): texts are only owned whole (since game 0.11.0), so
  // a save that bought a text's acts or scenes owns that whole text. And staff
  // departments now open through research, so a save that has built one has
  // done its research.
  6: (s) => {
    if (Array.isArray(s.owned)) {
      const ids = (s.owned as unknown[]).filter((x): x is string => typeof x === 'string').map((x) => x.split(':')[0]);
      s.owned = [...new Set(ids)];
    }
    const kinds = new Set((Array.isArray(s.office) ? s.office : []).map((r: { kind?: unknown } | null) => r?.kind));
    const done = Array.isArray(s.researched) ? (s.researched as unknown[]) : [];
    for (const p of research.projects) if (p.opens && kinds.has(p.opens) && !done.includes(p.id)) done.push(p.id);
    s.researched = done;
  },
  // Format 8 (v0.25.0): rooms remember how many squares were bought onto them
  // (room.bought), the only squares that can be sold back. Older saves count
  // every square past the size a room comes in, up to the squares bought.
  7: (s) => {
    const rooms = (Array.isArray(s.office) ? s.office : []) as { kind?: unknown; cells?: unknown; bought?: number }[];
    let left = typeof s.squaresBought === 'number' ? Math.max(0, Math.floor(s.squaresBought)) : 0;
    rooms.forEach((r, i) => {
      if (!r || !Array.isArray(r.cells)) return;
      const size =
        i === 0 ? officeRules.starterWidth * officeRules.starterHeight
        : r.kind === 'office' ? managerOffice.width * managerOffice.height
        : officeRules.newRoomWidth * officeRules.newRoomHeight;
      const bought = Math.min(left, Math.max(0, r.cells.length - size));
      if (bought > 0) r.bought = bought;
      left -= bought;
    });
    // Every department gets a free first monkey when its room is built: not
    // the ones built already, even if they are sold and built again.
    const staff: Record<string, string> = { lab: research.id, hr: hr.id, marketing: 'marketing', codebreaking: 'codebreaking', records: 'records' };
    s.freeHires = rooms.flatMap((r) => (r?.kind === 'department' && typeof (r as { department?: unknown }).department === 'string' ? [(r as { department: string }).department] : staff[r?.kind as string] ? [staff[r!.kind as string]] : []));
  },
  // Format 9 (v0.30.0): word slots belong to managers (Justin, 2026-12-02). A
  // department with a manager keeps its slots as that manager's; the others'
  // slots go, and the Lines they cost come back.
  8: (s) => {
    const open = (Array.isArray(s.departments) ? s.departments : []).filter((d): d is string => typeof d === 'string');
    const deptOf = (d: unknown) => (typeof d === 'string' && open.includes(d) ? d : (open[0] ?? ''));
    const managed = new Set(
      (Array.isArray(s.monkeys) ? s.monkeys : []).flatMap((m: { manager?: unknown; department?: unknown; tempLeft?: unknown } | null) =>
        m?.manager === true && !(typeof m.tempLeft === 'number' && m.tempLeft > 0) ? [deptOf(m.department)] : [],
      ),
    );
    const slots = (Array.isArray(s.slots) ? s.slots : []) as { department?: unknown }[];
    const dropped: Record<string, number> = {};
    s.slots = slots.filter((x) => {
      const d = deptOf(x?.department);
      if (managed.has(d)) return true;
      dropped[d] = (dropped[d] ?? 0) + 1;
      return false;
    });
    let refund = 0;
    for (const n of Object.values(dropped)) for (let k = 0; k < n; k++) refund += slotCost(k);
    s.lines = (typeof s.lines === 'number' ? s.lines : 0) + refund;
  },
  // Format 10 (Justin, 2026-12-03): researchers are assigned to projects, and
  // several can run at once. The one project under way, with its progress,
  // becomes the only entry of researching, worked on by every researcher.
  9: (s) => {
    const id = typeof s.researching === 'string' ? s.researching : '';
    s.researching = id ? { [id]: typeof s.researchProgress === 'number' ? s.researchProgress : 0 } : {};
    delete s.researchProgress;
    for (const m of (Array.isArray(s.monkeys) ? s.monkeys : []) as { department?: unknown; project?: unknown }[]) if (m && m.department === research.id && id) m.project = id;
  },
  // Format 11 (Justin, 2026-12-04): the old promotions (one every 5 raises)
  // are now seniority, and a promotion moves a monkey up a tier: managers
  // are tier 2, everyone else tier 1.
  10: (s) => {
    for (const m of (Array.isArray(s.monkeys) ? s.monkeys : []) as { promotions?: unknown; seniority?: unknown; manager?: unknown; tier?: unknown }[]) {
      if (!m) continue;
      m.seniority = typeof m.promotions === 'number' ? m.promotions : 0;
      delete m.promotions;
      m.tier = m.manager === true ? 2 : 1;
    }
  },
  // Format 12 (Justin, 2026-12-04/05): a typing manager's bonus and word slots
  // are one Manager level, with a slot at level 1 and one more every
  // managers.slotEvery levels, so a manager keeps its slots and gets the level
  // they call for if that's more than it had; Accounting's rent and power
  // clerks are one Billing clerk (the second one loses its duty and takes the
  // next free one).
  11: (s) => {
    const depts = Array.isArray(s.departments) ? (s.departments as unknown[]) : [];
    const deptOf = (d: unknown) => (typeof d === 'string' && d ? d : typeof depts[0] === 'string' ? depts[0] : '');
    const slots = (Array.isArray(s.slots) ? s.slots : []) as { department?: unknown }[];
    let billing = false;
    for (const m of (Array.isArray(s.monkeys) ? s.monkeys : []) as { manager?: unknown; department?: unknown; managerLevel?: unknown; duty?: unknown }[]) {
      if (!m) continue;
      if (m.manager === true) {
        const n = slots.filter((x) => x && deptOf(x.department) === deptOf(m.department)).length;
        const level = typeof m.managerLevel === 'number' ? m.managerLevel : 0;
        if (n > 0) m.managerLevel = Math.max(level, 1 + managers.slotEvery * (n - 1));
      }
      if (m.department === accounting.id && (m.duty === 'rent' || m.duty === 'power')) {
        m.duty = billing ? '' : 'billing';
        billing = true;
      }
    }
  },
  // Format 13 (Justin, 2026-12-04): the Starting combo upgrade, one for the
  // whole company, became Training, bought for each monkey: every monkey
  // (temps and other branches' too) keeps the starting combo it had.
  12: (s) => {
    const level = typeof s.comboStartLevel === 'number' && s.comboStartLevel > 0 ? Math.floor(s.comboStartLevel) : 0;
    delete s.comboStartLevel;
    for (const m of (Array.isArray(s.monkeys) ? s.monkeys : []) as Record<string, unknown>[]) if (m && typeof m === 'object') m.training = level;
    // Each branch's fields run this migration next (see deserialize): they take the company's level with them.
    for (const b of (Array.isArray(s.branches) ? s.branches : []) as { fields?: RawState }[]) if (b?.fields && typeof b.fields === 'object') b.fields.comboStartLevel = level;
  },
  // Format 14 (Justin, 2026-12-05): foreign alphabets come a letter at a time. A save that already has a
  // Greek or Latin text keeps its whole alphabet. (Branches' fields hold no owned texts: they skip it.)
  13: (s) => {
    if (!Array.isArray(s.owned)) return;
    const has = (prefix: string[]) => (s.owned as unknown[]).some((k) => typeof k === 'string' && prefix.some((p) => k.startsWith(`${p}:`)));
    const letters: Record<string, string[]> = {};
    if (has(['metaphysics-1-4', 'generatione'])) letters.greek = [...codebreaking.order.greek];
    if (has(['natura'])) letters.latin = [...codebreaking.order.latin];
    s.foreignLetters = letters;
  },
  // Format 15 (Justin, 2026-12-15): six stats from 1 to 100 instead of speed and stamina
  // from 0.8 to 1.2 (a temp's up to 1.4). Those two carry over (0.8 = 10, 1.2 = 100, at
  // most 100); the four new ones are rolled when the save loads (giveTraits). Monkeys,
  // candidates, temps and applicants alike; other branches' fields run this too.
  14: (s) => {
    const scale = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.max(monkeyStats.min, Math.min(monkeyStats.max, Math.round(monkeyStats.min + ((v - 0.8) / 0.4) * (monkeyStats.max - monkeyStats.min)))) : undefined);
    for (const list of [s.monkeys, s.candidates, s.temps, s.applicants]) {
      for (const m of (Array.isArray(list) ? list : []) as Record<string, unknown>[]) {
        if (!m || typeof m !== 'object') continue;
        const speed = scale(m.speedStat);
        const stamina = scale(m.stamina);
        m.stats = { ...(speed ? { speed } : {}), ...(stamina ? { stamina } : {}) };
        delete m.speedStat;
        delete m.stamina;
      }
    }
  },
};

/** A number for each foreign language (codebreaking.order) from a save: 0 or more, whole with `whole`. */
function perLanguage(v: unknown, whole = false): Record<string, number> {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  return Object.fromEntries(
    Object.keys(codebreaking.order)
      .filter((lang) => typeof o[lang] === 'number' && Number.isFinite(o[lang]))
      .map((lang) => [lang, whole ? Math.floor(Math.max(0, o[lang] as number)) : Math.max(0, o[lang] as number)]),
  );
}

/** A paid message under way from a save (see CodeMessage in state.ts), or null. */
function codeMessageOf(v: unknown): CodeMessage | null {
  const m = v as Record<string, unknown> | null | undefined;
  if (!m || typeof m !== 'object' || typeof m.n !== 'number') return null;
  const words = (Array.isArray(m.words) ? m.words : []).filter((w): w is string => typeof w === 'string');
  return { n: Math.max(0, Math.floor(m.n)), words, current: typeof m.current === 'string' ? m.current : '', tries: Math.max(0, typeof m.tries === 'number' ? m.tries : 0) };
}

/** Fan mail from a save, with defaults for anything missing (see FanMail in state.ts). */
function fanMailOf(v: unknown): FanMail {
  const f = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const n = (x: unknown, fallback: number) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);
  const sender = (x: unknown): FanSender | null => {
    const o = x as Partial<FanSender> | null;
    return o && typeof o.name === 'string' && typeof o.age === 'number' ? { name: o.name, age: Math.floor(o.age) } : null;
  };
  const pile = (Array.isArray(f.pile) ? f.pile : []).map(sender).filter((x): x is FanSender => !!x);
  const l = f.letter as Record<string, unknown> | null | undefined;
  const from = l ? sender(l.from) : null;
  const letter = l && from && typeof l.template === 'number' && fanMailRules.templates[l.template] ? { from, template: l.template, words: (Array.isArray(l.words) ? l.words : []).filter((w): w is string => typeof w === 'string'), wait: Math.max(0, n(l.wait, 0)) } : null;
  const replies = (Array.isArray(f.replies) ? f.replies : []).flatMap((r: { from?: unknown; text?: unknown }) => {
    const who = sender(r?.from);
    return who && typeof r.text === 'string' ? [{ from: who, text: r.text }] : [];
  });
  return { pile, letter, replies: replies.slice(0, fanMailRules.keepReplies), wait: Math.max(0, n(f.wait, 0)) };
}

/** A save's versions (format and game), or null if it isn't a save. Saves from before game versions say ''. */
export function saveVersions(raw: string | null): { version: number; gameVersion: string } | null {
  try {
    const file = raw ? JSON.parse(raw) : null;
    if (!file || typeof file.version !== 'number') return null;
    return { version: file.version, gameVersion: typeof file.gameVersion === 'string' ? file.gameVersion : '' };
  } catch {
    return null;
  }
}

/** Parses a save, falling back to defaults for missing or corrupt fields. */
/** Counts of stored things by id, keeping only known ids and whole counts above 0. */
function storedCounts(v: unknown, known: (id: string) => boolean): Record<string, number> {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter(([id, n]) => known(id) && typeof n === 'number' && Number.isFinite(n) && n >= 1)
      .map(([id, n]) => [id, Math.floor(n as number)]),
  );
}

export function deserialize(raw: string | null, now = Date.now()): GameState {
  const fresh = createInitialState(now);
  if (!raw) return fresh;
  try {
    const file = JSON.parse(raw) as { version?: number; state?: Partial<GameState> & { play?: unknown } };
    if (typeof file.version !== 'number' || file.version < 2) return fresh;
    // Older saves are brought up to date one version at a time; newer ones load as well as they can.
    const old = (file.state ?? {}) as RawState;
    // Other branches' fields (see branchKeys) go through the same migrations.
    const rawBranches = (Array.isArray(old.branches) ? old.branches : []) as { name?: unknown; fields?: unknown; ranUntil?: unknown }[];
    for (let v = file.version; v < SAVE_VERSION; v++) {
      migrations[v]?.(old);
      for (const b of rawBranches) if (b?.fields && typeof b.fields === 'object') migrations[v]?.(b.fields as RawState);
    }
    const s = old as Partial<GameState> & { play?: unknown };
    const num = (v: unknown, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    const strings = (v: unknown) =>
      Array.isArray(v) ? v.filter((w): w is string => typeof w === 'string') : [];
    const weekStats = (v: unknown): WeekStats => {
      const w = (v ?? {}) as Partial<WeekStats>;
      return { letters: Math.max(0, num(w.letters, 0)), words: Math.max(0, num(w.words, 0)), lines: Math.max(0, num(w.lines, 0)), earned: Math.max(0, num(w.earned, 0)) };
    };
    const oldTypingLevel = Math.max(0, Math.floor(num((s as { typingLevel?: unknown }).typingLevel, 0)));
    // Hidden stats, each from monkeyStats.min to max; others (and missing ones, in old saves) are picked again.
    const statsOf = (v: unknown): Record<string, number> => {
      const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
      return Object.fromEntries(
        monkeyStats.stats
          .filter((st) => typeof o[st.id] === 'number' && (o[st.id] as number) >= monkeyStats.min && (o[st.id] as number) <= monkeyStats.max)
          .map((st) => [st.id, Math.round(o[st.id] as number)]),
      );
    };
    // Temps and applicants from before format 15 keep their speed and stamina; their new stats start in the middle.
    const middleStats = Object.fromEntries(monkeyStats.stats.map((st) => [st.id, monkeyStats.middle]));
    const fullStats = (c: { stats: Record<string, number> }) => monkeyStats.stats.every((st) => c.stats[st.id]);
    const monkey = (m: Partial<MonkeyState>): MonkeyState => ({
      name: str(m?.name),
      department: str(m?.department),
      manager: !!m?.manager,
      managerLevel: Math.max(0, Math.floor(num(m?.managerLevel, 0))),
      sentenceStreak: Math.max(0, num(m?.sentenceStreak, 0)),
      slotWait: Math.max(0, num(m?.slotWait, 0)),
      target:
        m?.target && typeof m.target.play === 'string' && Number.isInteger(m.target.index)
          ? { play: m.target.play, index: m.target.index }
          : null,
      pending: str(m?.pending),
      line: Array.isArray(m?.line)
        ? m.line
            .filter((seg) => typeof seg?.text === 'string')
            .map((seg) => ({ text: seg.text, scored: !!seg.scored }))
        : [],
      progress: num(m?.progress, 0),
      chainWords: strings(m?.chainWords),
      chainPoints: num(m?.chainPoints, 0),
      chainRecent: strings(m?.chainRecent),
      chainLength: Math.max(0, Math.floor(num(m?.chainLength, 0))),
      chainCounted: Math.max(0, Math.floor(num(m?.chainCounted, 0))),
      chainAll: strings(m?.chainAll).filter((w) => /^\p{Lu}+$/u.test(w)),
      // Saves from before per-monkey skill had one shared "Faster typing" level: every monkey keeps it,
      // with the typewriter it needs.
      skill: Math.max(0, Math.floor(num(m?.skill, oldTypingLevel))),
      typewriter: Math.max(0, Math.floor(num(m?.typewriter, Math.max(0, Math.ceil(oldTypingLevel / typing.levelsPerTypewriter) - 1)))),
      energy: Math.min(1, Math.max(0, num(m?.energy, 1))),
      shift: workday.shifts.some((x) => x.id === m?.shift) ? str(m?.shift) : 'day',
      refreshed: Math.max(0, num(m?.refreshed, 0)),
      performer: ['over', 'under', 'none'].includes(str(m?.performer)) ? str(m?.performer) : '',
      week: weekStats(m?.week),
      lastWeek: weekStats(m?.lastWeek),
      owed: Math.max(0, num(m?.owed, 0)),
      owedSince: num(m?.owedSince, -1) >= 0 ? num(m?.owedSince, -1) : -1,
      event: ['sick', 'drama', 'party'].includes(str(m?.event)) ? str(m?.event) : '',
      eventUntil: Math.max(0, num(m?.eventUntil, 0)),
      // Saves from before hats kept their hats in accessories.
      hat: [str(m?.hat), ...strings((m as { accessories?: unknown })?.accessories)].find((id) => hats.some((h) => h.id === id)) ?? '',
      hatColor: hatColors.some((c) => c.id === m?.hatColor) ? str(m?.hatColor) : '',
      petHappiness: Math.min(petting.maxHappiness, Math.max(0, num(m?.petHappiness, 0))),
      trait: [...traits, ...accountingTraits].some((t) => t.id === m?.trait) ? str(m?.trait) : '',
      stats: statsOf(m?.stats),
      tempLeft: Math.max(0, num(m?.tempLeft, 0)),
      worked: Math.max(0, num(m?.worked, 0)),
      number: Math.max(0, Math.floor(num(m?.number, 0))),
      duty: (m?.department === accounting.id && accounting.duties.some((d) => d.id === m?.duty)) || (m?.department === hr.id && hr.roles.some((r) => r.id === m?.duty)) ? str(m?.duty) : '',
      level: Math.max(0, Math.floor(num(m?.level, 0))),
      seniority: Math.max(0, Math.floor(num(m?.seniority, 0))),
      tier: Math.max(m?.manager === true ? 2 : 1, Math.floor(num(m?.tier, 1))),
      markets: m?.department === 'marketing' ? strings(m?.markets) : [],
      payCut: Math.min(hr.maxPayCut, Math.max(0, num(m?.payCut, 0))),
      training: Math.max(0, Math.floor(num(m?.training, 0))),
      project: m?.department === research.id && research.projects.some((p) => p.id === m?.project) ? str(m?.project) : '',
      // Feelings about each job; jobs missing (added since the save) are picked when the game runs.
      // Accounting's feeling is picked when a monkey becomes a clerk (assignClerk), so it isn't in monkeyStats.jobs.
      jobs: Object.fromEntries(
        [...monkeyStats.jobs.map((j) => j.id), accounting.id]
          .map((id) => [id, (m?.jobs as Record<string, unknown> | undefined)?.[id]])
          .filter(([, f]) => monkeyStats.feelings.some((x) => x.id === f)) as [string, string][],
      ),
    });
    const isCell = (c: unknown): c is [number, number] => Array.isArray(c) && c.length === 2 && c.every((n) => Number.isInteger(n));
    const rooms: Room[] = (Array.isArray(s.office) ? (s.office as Partial<Room>[]) : [])
      .filter((r) => r && typeof r.id === 'string' && (r.kind === 'department' || r.kind === 'break' || r.kind === 'office' || r.kind === 'lab' || r.kind === 'hr' || r.kind === 'marketing' || r.kind === 'codebreaking' || r.kind === 'library' || r.kind === 'records' || r.kind === 'accounting' || r.kind === 'annex') && Array.isArray(r.cells))
      .map((r) => ({ id: r.id!, kind: r.kind!, department: str(r.department), cells: r.cells!.filter(isCell).map(([x, y]) => [x, y] as [number, number]), ...(num(r.bought, 0) >= 1 ? { bought: Math.floor(num(r.bought, 0)) } : {}) }))
      .filter((r) => r.cells.length > 0);
    const completed: Record<string, number[]> = {};
    if (s.completed && typeof s.completed === 'object') {
      for (const [id, list] of Object.entries(s.completed)) {
        if (Array.isArray(list)) completed[id] = list.filter((i) => Number.isInteger(i) && i >= 0);
      }
    }
    const l = s.lastLine;
    const lastLine =
      l && typeof l.play === 'string' && Number.isInteger(l.index)
        ? { play: l.play, index: l.index, firstTime: !!l.firstTime, points: num(l.points, 0), sentence: !!l.sentence }
        : null;
    // Monkeys from before M-numbers were kept get the one their place gave them.
    const monkeys = Array.isArray(s.monkeys) ? s.monkeys.map(monkey).map((m, i) => ({ ...m, number: m.number || i + 1 })) : [];
    // Monkeys from before names were given out get one now.
    for (const m of monkeys) if (!m.name) m.name = monkeyNameFor(m.number, monkeys.map((o) => o.name));
    const ms = s.lastMilestone;
    const lastMilestone =
      ms && ['scene', 'act', 'play', 'sonnet'].includes(ms.kind) && typeof ms.play === 'string'
        ? {
            kind: ms.kind,
            play: ms.play,
            act: num(ms.act, 0),
            scene: num(ms.scene, 0),
            sentences: num(ms.sentences, 0),
            bonus: num(ms.bonus, 0),
          }
        : null;
    const counts = (v: unknown, key: RegExp) =>
      Object.fromEntries(
        Object.entries(v && typeof v === 'object' ? v : {}).filter(
          ([k, n]) => key.test(k) && typeof n === 'number' && Number.isInteger(n) && n > 0,
        ),
      ) as Record<string, number>;
    const st: Partial<Stats> = s.stats && typeof s.stats === 'object' ? s.stats : {};
    const ll = st.longestLine;
    const stats: Stats = {
      letters: counts(st.letters, /^\p{Lu}$/u),
      words: counts(st.words, /^\p{Lu}+$/u),
      longestWord: /^\p{Lu}*$/u.test(str(st.longestWord)) ? str(st.longestWord) : '',
      bestWord: /^\p{Lu}*$/u.test(str(st.bestWord)) ? str(st.bestWord) : '',
      bestWordPoints: Math.max(0, num(st.bestWordPoints, 0)),
      longestChain: Math.max(0, Math.floor(num(st.longestChain, 0))),
      linesTyped: Math.max(0, Math.floor(num(st.linesTyped, 0))),
      longestLine:
        ll && typeof ll.play === 'string' && Number.isInteger(ll.index) && ll.index >= 0
          ? { play: ll.play, index: ll.index }
          : null,
      bestLinePoints: Math.max(0, num(st.bestLinePoints, 0)),
      pets: Math.max(0, Math.floor(num(st.pets, 0))),
      paid: Math.max(0, num(st.paid, 0)),
      chainSentences: Math.max(0, Math.floor(num(st.chainSentences, 0))),
      sentencesWritten: Math.max(0, Math.floor(num(st.sentencesWritten, 0))),
      longestSentence: strings(st.longestSentence).filter((w) => /^\p{Lu}+$/u.test(w)),
      secondsTyping: Math.max(0, num(st.secondsTyping, 0)),
      secondsOpen: Math.max(0, num(st.secondsOpen, 0)),
      secondsAway: Math.max(0, num(st.secondsAway, 0)),
      dyes: Math.max(0, Math.floor(num(st.dyes, 0))),
      flipsWon: Math.max(0, Math.floor(num(st.flipsWon, 0))),
      flipsLost: Math.max(0, Math.floor(num(st.flipsLost, 0))),
      renamed: Math.max(0, Math.floor(num(st.renamed, 0))),
      pangrams: Math.max(0, Math.floor(num(st.pangrams, 0))),
    };
    const oldPlay = file.version === 2 ? str(s.play) : '';
    const pinned = (Array.isArray(s.pinned) ? (s.pinned as unknown[]) : [])
      .map((p) => (typeof p === 'number' ? { play: oldPlay, index: p } : (p as Pin)))
      .filter((p) => p && typeof p.play === 'string' && p.play && Number.isInteger(p.index) && p.index >= 0)
      .map((p) => ({ play: p.play, index: p.index }));
    // Saves from before the opening's newspaper (no player field) have hired already, and their shop shows everything.
    const player = s.player && typeof s.player === 'object' ? monkey(s.player) : null;
    const state: GameState = {
      introSeen: s.introSeen !== false, // saves from before the intro have seen it
      player,
      playerPresses: Math.max(0, Math.floor(num(s.playerPresses, 0))),
      manuscript: str(s.manuscript),
      newspaperNote: s.newspaperNote === true,
      manuscriptNote: s.manuscriptNote === true,
      newspaper: (Array.isArray(s.newspaper) ? s.newspaper : []).filter((a) => a && typeof a.name === 'string').map((a) => ({ name: a.name, blurb: str(a.blurb) })),
      currency: num(s.currency, fresh.currency),
      totalEarned: num(s.totalEarned, fresh.totalEarned),
      sentences: num(s.sentences, 0),
      lines: num(s.lines, 0),
      words: num(s.words, Object.keys(stats.words).length), // saves from before Words count what they've spelled
      office: rooms,
      halls: (Array.isArray(s.halls) ? (s.halls as unknown[]) : []).filter(isCell).map(([x, y]) => [x, y] as [number, number]),
      doors: (Array.isArray(s.doors) ? (s.doors as Partial<Door>[]) : [])
        .filter((d) => d && Number.isInteger(d.x) && Number.isInteger(d.y) && ['n', 'e', 's', 'w'].includes(d.side as string))
        .map((d) => ({ x: d.x!, y: d.y!, side: d.side! })),
      windows: (Array.isArray(s.windows) ? (s.windows as Partial<Door>[]) : [])
        .filter((d) => d && Number.isInteger(d.x) && Number.isInteger(d.y) && ['n', 'e', 's', 'w'].includes(d.side as string))
        .map((d) => ({ x: d.x!, y: d.y!, side: d.side! })),
      fengShuiBook: s.fengShuiBook === true,
      managerBook: s.managerBook === true,
      researchOpen: s.researchOpen === true,
      managerChairs: strings(s.managerChairs),
      safes: Object.fromEntries(
        Object.entries(s.safes && typeof s.safes === 'object' ? (s.safes as Record<string, Partial<SafeState>>) : {})
          .filter(([, x]) => typeof x?.combo === 'string' && /^[A-Z0-9]+$/.test(x.combo))
          .map(([g, x], i) => [g, { level: Math.max(0, Math.floor(num(x.level, i))), combo: x.combo!, tries: Math.max(0, num(x.tries, 0)), open: x.open === true, held: str(x.held) }]),
      ),
      codebreakFocus: str(s.codebreakFocus),
      codebreakQueue: strings(s.codebreakQueue),
      codeMessage: codeMessageOf(s.codeMessage),
      codeMessages: (Array.isArray(s.codeMessages) ? (s.codeMessages as Record<string, unknown>[]) : [])
        .filter((x) => x && typeof x.text === 'string')
        .map((x) => ({ n: Math.max(0, Math.floor(num(x.n, 0))), text: x.text as string, pay: Math.max(0, num(x.pay, 0)) }))
        .slice(0, codeMessageRules.keep),
      messageWait: Math.max(0, num(s.messageWait, 0)),
      foreignLetters: Object.fromEntries(
        Object.entries(codebreaking.order).map(([lang, order]) => {
          const had = (s.foreignLetters as Record<string, unknown> | undefined)?.[lang];
          return [lang, (Array.isArray(had) ? had : []).filter((c, k, all): c is string => typeof c === 'string' && order.includes(c) && all.indexOf(c) === k)];
        }).filter(([, l]) => l.length > 0),
      ),
      alphabetTries: perLanguage(s.alphabetTries),
      foreignFree: perLanguage(s.foreignFree, true),
      foreignLetterWords: perLanguage(s.foreignLetterWords),
      telegrams: (Array.isArray(s.telegrams) ? (s.telegrams as Partial<TelegramState>[]) : [])
        .filter((t) => t && t.key && Array.isArray(t.key.rotors) && t.key.rotors.length === 3 && t.key.rotors.every((r) => Number.isInteger(r) && r >= 0 && r < 5) && /^[A-Z]{3}$/.test(str(t.key.start)) && /^([A-Z]{2})*$/.test(str(t.key.plugs)))
        .map((t) => ({ key: { rotors: [...t.key!.rotors], start: t.key!.start, plugs: t.key!.plugs }, tested: Math.max(0, num(t.tested, 0)), keyAt: Math.max(1, num(t.keyAt, 1)), read: t.read === true })),
      telegramWait: Math.max(0, num(s.telegramWait, 0)),
      researching: Object.fromEntries(
        Object.entries(s.researching && typeof s.researching === 'object' ? (s.researching as Record<string, unknown>) : {})
          .filter(([id]) => research.projects.some((p) => p.id === id) && !strings(s.researched).includes(id))
          .map(([id, n]) => [id, Math.max(0, num(n, 0))]),
      ),
      // Temps once came in HR's list of candidates; now they have their own (temps).
      candidates: (Array.isArray(s.candidates) ? (s.candidates as Partial<MonkeyState>[]) : [])
        .map((c) => monkey(c))
        .filter((c) => c.trait && fullStats(c) && Object.keys(c.jobs).length > 0 && !(c.tempLeft > 0))
        .map(({ trait, stats, jobs }) => ({ trait, stats, jobs, tempLeft: 0 })),
      temps: (Array.isArray(s.temps) ? (s.temps as Partial<MonkeyState>[]) : [])
        .map((c) => ({ ...monkey(c), luck: num((c as { luck?: unknown }).luck, 0) }))
        .filter((c) => c.trait && Object.keys(c.jobs).length > 0 && c.tempLeft > 0)
        .map(({ trait, stats, jobs, tempLeft, luck }) => ({ trait, stats: fullStats({ stats }) ? stats : { ...middleStats, ...stats }, jobs, tempLeft, luck })),
      bananaRate: Math.max(0, num(s.bananaRate, 0)),
      applicants: (Array.isArray(s.applicants) ? (s.applicants as Partial<MonkeyState>[]) : [])
        .map((c) => monkey(c))
        .filter((c) => c.trait && Object.keys(c.jobs).length > 0)
        .map(({ trait, stats, jobs }) => ({ trait, stats: fullStats({ stats }) ? stats : { ...middleStats, ...stats }, jobs, tempLeft: 0 })),
      applicantsFor: str(s.applicantsFor),
      freeHires: strings(s.freeHires),
      candidatesIn: Math.max(0, num(s.candidatesIn, 0)),
      stored: {
        furniture: storedCounts((s.stored as { furniture?: unknown } | undefined)?.furniture, (id) => furnitureKinds.some((k) => k.id === id)),
        hats: storedCounts((s.stored as { hats?: unknown } | undefined)?.hats, (key) => {
          const [id, color = ''] = key.split(':');
          return hats.some((h) => h.id === id) && (!color || hatColors.some((c) => c.id === color));
        }),
      },
      researched: strings(s.researched).filter((id) => research.projects.some((p) => p.id === id)),
      researchQueue: strings(s.researchQueue).filter((id) => research.projects.some((p) => p.id === id) && !strings(s.researched).includes(id)),
      fanMail: fanMailOf(s.fanMail),
      recentWords: strings(s.recentWords).filter((w) => /^[A-Z]+$/.test(w)).slice(-50),
      researchersHired: Math.max(0, Math.floor(num(s.researchersHired, 0))),
      squaresBought: Math.max(0, Math.floor(num(s.squaresBought, 0))),
      furniture: (Array.isArray(s.furniture) ? s.furniture : [])
        .filter((f) => f && (f.kind === desk.id || furnitureKinds.some((k) => k.id === f.kind)) && typeof f.room === 'string' && Number.isInteger(f.x) && Number.isInteger(f.y))
        .map((f) => ({ kind: f.kind, room: f.room, x: f.x, y: f.y, ...(f.turned === true ? { turned: true } : {}) })),
      goal: typeof s.goal === 'string' ? s.goal : '',
      opensAll: s.opensAll === true,
      tipsSeen: strings(s.tipsSeen),
      tip: typeof s.tip === 'string' && tipRules.some((t) => t.id === s.tip) ? s.tip : '',
      departments: strings(s.departments).filter((g) => ['comedy', 'history', 'tragedy', 'sonnet', 'greek'].includes(g)),
      owned: oldPlay ? [oldPlay] : strings(s.owned),
      completed,
      scenesDone: strings(s.scenesDone),
      actsDone: strings(s.actsDone),
      playsDone: strings(s.playsDone),
      shelved: strings(s.shelved),
      classical: s.classical === 'latin' ? 'latin' : 'greek',
      galleries: typeof s.galleries === 'number' && s.galleries >= 0 ? Math.floor(s.galleries) : 0,
      recordBooks: Array.isArray(s.recordBooks) ? s.recordBooks.filter(Array.isArray).map(strings) : [],
      recordDraft: strings(s.recordDraft),
      recordCatch: Math.max(0, num(s.recordCatch, 0)),
      revealed: [...strings(s.revealed), ...(s.player === undefined ? earlyShopKeys.filter((k) => !strings(s.revealed).includes(k)) : [])],
      lastMilestone,
      pointsBonus: Math.max(0, num(s.pointsBonus, 0)),
      speedBonus: Math.max(0, num(s.speedBonus, 0)),
      pinned,
      lastLine,
      keys: strings(s.keys).filter((k) => /^[A-Z]+$/.test(k)),
      keyNote: typeof s.keyNote === 'string' ? s.keyNote : '',
      slots: Array.isArray(s.slots)
        ? s.slots
            .filter((x) => x && Number.isInteger(x.position) && x.position > 0)
            .map((x) => ({ department: str(x.department), position: x.position, word: /^\p{Lu}*$/u.test(str(x.word)) ? str(x.word) : '', on: !!x.on }))
        : [],
      letters: Array.isArray(s.letters)
        ? s.letters.filter((l) => typeof l === 'string' && /^[A-Z]$/.test(l))
        : [],
      monkeys: monkeys.length > 0 || player ? monkeys : [{ ...createMonkey(), number: 1, name: monkeyNameFor(1, []) }],
      monkeysBought: Object.fromEntries(
        Object.entries(s.monkeysBought && typeof s.monkeysBought === 'object' ? (s.monkeysBought as Record<string, unknown>) : {}).map(([k, v]) => [k, Math.max(0, Math.floor(num(v, 0)))]),
      ),
      unassignedMonkeys: Math.max(0, Math.floor(num(s.unassignedMonkeys, 0))),
      wordsTyped: num(s.wordsTyped, 0),
      lastWord: str(s.lastWord),
      lastWordPoints: num(s.lastWordPoints, 0),
      lately: {
        longWord: str(s.lately?.longWord),
        longWordAt: num(s.lately?.longWordAt, 0),
        lastSentence: strings(s.lately?.lastSentence),
        longSentence: strings(s.lately?.longSentence),
        longSentenceAt: num(s.lately?.longSentenceAt, 0),
        news: (Array.isArray(s.lately?.news) ? s.lately.news : []).filter((n) => n && typeof n.text === 'string').map((n) => ({ text: n.text, at: num(n.at, 0) })),
      },
      settings: { autoPlaceFurniture: s.settings?.autoPlaceFurniture !== false, lightBackground: s.settings?.lightBackground === true,
        homeDepartment: typeof s.settings?.homeDepartment === 'string' ? s.settings.homeDepartment : '',
        scientific: s.settings?.scientific === true,
        screenAtTop: s.settings?.screenAtTop === true,
        mouse: s.settings?.mouse !== false,
        tips: s.settings?.tips !== false,
      },
      stats,
      achievements: strings(s.achievements),
      clock: Math.max(0, num(s.clock, workday.startClock)),
      night: s.night && typeof s.night === 'object'
        ? {
            nights: Math.max(1, Math.floor(num(s.night.nights, 1))),
            letters: Math.max(0, num(s.night.letters, 0)),
            words: Math.max(0, num(s.night.words, 0)),
            bananas: Math.max(0, num(s.night.bananas, 0)),
            lines: Math.max(0, num(s.night.lines, 0)),
            typists: Math.max(0, num(s.night.typists, 0)),
            best: typeof s.night.best === 'string' ? s.night.best : '',
            news: Array.isArray(s.night.news) ? s.night.news.filter((t: unknown) => typeof t === 'string') : [],
            events: Array.isArray(s.night.events) ? s.night.events.filter((t: unknown) => typeof t === 'string') : [],
          }
        : null,
      rent: {
        firstPaidAt: num(s.rent?.firstPaidAt, -1) >= 0 ? num(s.rent?.firstPaidAt, -1) : -1,
        due: s.rent?.due === true,
        letter: s.rent?.letter === true,
        owed: Math.max(0, num(s.rent?.owed, 0)),
        owedSince: num(s.rent?.owedSince, -1) >= 0 ? num(s.rent?.owedSince, -1) : -1,
        warned: Math.max(0, Math.floor(num(s.rent?.warned, 0))),
        earned: Math.max(0, num(s.rent?.earned, 0)),
      },
      accountingOpen: s.accountingOpen === true,
      bankOpen: s.bankOpen === true,
      credits: Math.max(0, num(s.credits, 0)),
      interestLevel: Math.max(0, Math.floor(num(s.interestLevel, 0))),
      payroll: { week: Math.max(0, Math.floor(num(s.payroll?.week, 0))), events: (Array.isArray(s.payroll?.events) ? s.payroll.events : []).filter((e) => ['sick', 'drama', 'party'].includes(e?.kind)).map((e) => ({ kind: e.kind, names: strings(e.names), genre: str(e.genre), until: num(e.until, 0) })), seen: s.payroll?.seen !== false },
      folios: Math.max(0, Math.floor(num(s.folios, 0))),
      published: strings(s.published),
      folioPages: Math.max(0, Math.floor(num(s.folioPages, 0))),
      // Saves from before Folios multiplied each other: all pages in one.
      freeLetters: Math.max(0, Math.floor(num(s.freeLetters, 0))),
      letterWords: Math.max(-1, Math.floor(num(s.letterWords, -1))),
      letterGiftFor: typeof s.letterGiftFor === 'string' ? s.letterGiftFor : '',
      letterGifts: strings(s.letterGifts),
      folioBoost: num(s.folioBoost, 0) >= 1 ? num(s.folioBoost, 0) : 1 + Math.max(0, Math.floor(num(s.folioPages, 0))) * folio.bonusPerPage,
      lastSaved: num(s.lastSaved, now),
      branchName: typeof s.branchName === 'string' && s.branchName ? s.branchName : branchRules.headOffice,
      branches: [],
      branchesOpened: Math.max(0, Math.floor(num(s.branchesOpened, 0))),
      branchWait: Math.max(0, num(s.branchWait, 0)),
      branchAuto: s.branchAuto !== false,
    };
    // Each other branch is read as a whole game made of the company's fields and its own, then keeps its own.
    for (const b of rawBranches) {
      if (!b || typeof b.name !== 'string' || !b.fields || typeof b.fields !== 'object') continue;
      const whole = deserialize(JSON.stringify({ version: SAVE_VERSION, state: { ...s, ...(b.fields as object), branches: [] } }), now);
      state.branches.push({ name: b.name, fields: Object.fromEntries(branchKeys.map((k) => [k, whole[k]])) as Partial<GameState>, ranUntil: num(b.ranUntil, now) });
    }
    // Saves from before one Typing Department (Justin, 2026-12-15): the first department's first unfinished text is the goal.
    if (!state.goal && state.departments.length > 0) {
      const ids = [...new Set(state.owned.map((k) => k.split(':')[0]))];
      const inFirst = (id: string) => { const g = getPlay(id)?.genre; return !!g && departmentOf(g) === state.departments[0]; };
      state.goal = ids.find((id) => inFirst(id) && !state.playsDone.includes(id)) ?? ids.find(inFirst) ?? ids[0] ?? '';
    }
    state.departments = state.departments.slice(0, 1);
    // Saves from before rooms get an office that seats their monkeys.
    if (state.office.length === 0) furnishOffice(state);
    // Saves from before hallways had each room on its own grid: lay them out and connect them.
    if (!Array.isArray(s.halls)) layOutOffice(state);
    // Saves from before windows get one in every room; windows that don't face outside go.
    tidyDoors(state);
    if (!Array.isArray(s.windows)) for (const r of state.office) addWindow(state, r);
    return state;
  } catch {
    return fresh;
  }
}

/** Where a save lives. The terminal uses a file; a browser front end could use localStorage. */
export interface SaveStorage {
  read(): string | null;
  write(data: string): void;
  clear(): void;
}

export function save(state: GameState, storage: SaveStorage, now = Date.now()): void {
  state.lastSaved = now;
  storage.write(serialize(state));
}

export function load(storage: SaveStorage, now = Date.now()): GameState {
  return deserialize(storage.read(), now);
}
