/**
 * talk.ts
 *
 * The towns' conversations (.TLK), as C_A4B4 (U4_TALK.C) reads them: 16 entries of 0x120 bytes, an NPC's
 * conversation number n (maps.ts Npcs.talk) being entry n - 1. Each entry is three bytes and then twelve strings,
 * each ended by a NUL:
 *
 * - byte 0: after which topic the question is asked (3 job, 4 health, 5 the first keyword, 6 the second);
 * - byte 1: whether the question tests humility;
 * - byte 2: the chance the person turns away, or attacks (U4_TALK.C);
 * - the name, the pronoun, how they look, their job, their health, the answers to the two keywords, the question,
 *   the replies to yes and to no, and the two keywords (four letters, matched on four letters).
 *
 * The text keeps its line breaks ("\n") as the 1985 screen broke it.
 */

export type Topic = 'job' | 'health' | 'keyword1' | 'keyword2';

export interface TalkRecord {
  questionAfter: Topic | null;
  humility: boolean;
  turnAway: number;
  name: string;
  pronoun: string;
  look: string;
  job: string;
  health: string;
  answer1: string;
  answer2: string;
  question: string;
  yes: string;
  no: string;
  keyword1: string;
  keyword2: string;
}

/**
 * Who a conversation's topics heard are kept for (the Vocabulary's npc, words.ts markHeard): its record (1-16), past
 * the 32 figures a place's map holds, so every figure given the same conversation has heard what one of them said
 * (game/talk.ts topicHeard; the owner's, 2026-12-09). An older save keeps them by the figure.
 */
export const heardBy = (record: number): number => 100 + record;

const ENTRY = 0x120;
const TOPICS: Record<number, Topic> = { 3: 'job', 4: 'health', 5: 'keyword1', 6: 'keyword2' };
const FIELDS = ['name', 'pronoun', 'look', 'job', 'health', 'answer1', 'answer2', 'question', 'yes', 'no', 'keyword1', 'keyword2'] as const;

/** The 16 entries; an entry with no name is null. */
export function readTalk(data: Uint8Array): (TalkRecord | null)[] {
  if (data.length !== 16 * ENTRY) throw new Error(`TLK: ${data.length} bytes, expected ${16 * ENTRY}`);
  return Array.from({ length: 16 }, (_, e) => {
    const entry = data.subarray(e * ENTRY, (e + 1) * ENTRY);
    const strings: string[] = [];
    let at = 3;
    for (let i = 0; i < FIELDS.length; i++) {
      let end = at;
      while (end < ENTRY && entry[end] !== 0) end++;
      strings.push(String.fromCharCode(...entry.subarray(at, end)));
      at = end + 1;
    }
    if (!strings[0]) return null;
    const record = {
      questionAfter: TOPICS[entry[0]] ?? null,
      humility: entry[1] !== 0,
      turnAway: entry[2],
    } as TalkRecord;
    FIELDS.forEach((f, i) => (record[f] = strings[i] ?? ''));
    return record;
  });
}
