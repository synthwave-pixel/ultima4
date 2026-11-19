/**
 * u4fights.ts (a balance simulation, run by hand)
 *
 * How hard Ultima IV's fights are under each of the rules (Story, Modern, Classic): Ultima V's armour.ts for Ultima IV
 * - a party at four stages of a game (u4party.ts) against creatures from rats to the Balron, each matchup over many
 * seeds, played by auto combat. For each: how often the party won, lost or fled, how much of its hit points a won fight
 * cost, how many fell, and what each fight did to compassion, valor, justice and sacrifice (the deed table's).
 *
 *   node --import ./tools/node-ts.mjs tools/sim/u4fights.ts [fights=40] [stage=Mid] [rules=modern] [summary] [Orc ...]
 *
 * `summary` prints, for each rules, only the mean cost of a fight over every matchup (the hit points lost, a fight
 * lost all of them) and that against Classic's.
 */

import { useLexicon } from '../../src/game/lexicon.ts';
import { RULES } from '../../src/game/settings.ts';
import { creatureName } from '../../src/u4/data/avatarExe.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { CREATURES, STAGES, u4Data, u4Fight, type Result } from './u4party.ts';

const args = process.argv.slice(2).filter((a) => a !== '--');
const arg = (name: string): string | undefined => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
const fights = Number(arg('fights') ?? 40);
const stageOnly = arg('stage');
const rulesOnly = arg('rules');
const only = args.filter((a) => !a.includes('=') && a !== 'summary');
const summary = args.includes('summary');
/** Each rules' fights' costs, for the summary. */
const costs: Record<string, number[]> = {};
const d = u4Data();
useLexicon(u4Lexicon(d));

for (const foe of CREATURES.filter((t) => !only.length || only.includes(creatureName(d.exe, t))))
  for (const stage of STAGES.filter((st) => !stageOnly || st.name.startsWith(stageOnly)))
    for (const rules of RULES.filter((r) => !rulesOnly || r === rulesOnly)) {
      const all: Result[] = [];
      let broken = 0;
      for (let k = 0; k < fights; k++) {
        try {
          all.push(await u4Fight(stage, foe, rules, 1000 + k * 7919 + foe));
        } catch (e) {
          // A fight auto combat handed back (it went nowhere) is counted; anything else is a fault, and said.
          if (!/ran out of keys/.test((e as Error).message))
            console.error(`${creatureName(d.exe, foe)} ${stage.name} ${rules}: ${(e as Error).stack}`);
          broken++;
        }
      }
      for (const r of all) (costs[rules] ??= []).push(r.how === 'lost' ? 1 : r.lost);
      if (summary) continue;
      const won = all.filter((r) => r.how === 'won');
      const mean = (f: (r: Result) => number): number | null =>
        won.length ? +(won.reduce((n, r) => n + f(r), 0) / won.length).toFixed(3) : null;
      const rate = (how: string): number | null => (all.length ? +(all.filter((r) => r.how === how).length / all.length).toFixed(3) : null);
      console.log(
        JSON.stringify({
          foe: creatureName(d.exe, foe),
          stage: stage.name,
          rules,
          fights: all.length,
          broken,
          won: rate('won'),
          lost: rate('lost'),
          hpLost: mean((r) => r.lost),
          fell: mean((r) => r.fell),
          // Each fight's karma (fled and lost too), by virtue: compassion, valor, justice, sacrifice.
          karma: Object.fromEntries(
            (
              [
                ['compassion', 1],
                ['valor', 2],
                ['justice', 3],
                ['sacrifice', 4],
              ] as const
            ).map(([name, v]) => [name, all.length ? +(all.reduce((n, r) => n + r.karma[v], 0) / all.length).toFixed(2) : null]),
          ),
        }),
      );
    }

if (summary) {
  const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  const classic = costs.classic ? mean(costs.classic) : null;
  for (const [rules, xs] of Object.entries(costs))
    console.log(
      JSON.stringify({
        rules,
        cost: +mean(xs).toFixed(4),
        ofClassic: classic ? +(mean(xs) / classic).toFixed(3) : null,
      }),
    );
}
