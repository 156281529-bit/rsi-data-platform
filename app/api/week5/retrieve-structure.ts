import { createHash } from "node:crypto";
import library from "./structure-library.json";
import diverseLibrary from "./diverse-structures.json";

export type TransferProfile = {
  constraintSummary: string;
  constraintTags: string[];
  failureTags: string[];
};

export function retrieveStructure(profile: TransferProfile, availableSkillIds: string[], diverse = false, baselineAlreadyCorrect = false) {
  const allowed = new Set(availableSkillIds);
  const entries = diverse ? diverseLibrary : library;
  const ranked = entries.flatMap(entry => {
    if (!entry.skillOrder.every(skill => allowed.has(skill))) return [];
    if (diverse && baselineAlreadyCorrect && entry.skillOrder.some(skill => skill.endsWith("/WEEK5_MATCH_EXPERIENCE"))) return [];
    const constraints = entry.constraintTags.filter(tag => profile.constraintTags.includes(tag));
    const failures = entry.failureTags.filter(tag => profile.failureTags.includes(tag));
    return [{ ...entry, score: 3 * constraints.length + 2 * failures.length, constraints, failures }];
  }).sort((left, right) => right.score - left.score || left.sourceCase - right.sourceCase);
  const chosen = ranked[0]?.score > 0 ? ranked[0] : null;
  return {
    chosen,
    ranking: ranked.map(({ sourceCase, sourceTask, score, constraints, failures }) => ({
      sourceCase, sourceTask, score, constraints, failures,
    })),
  };
}

export function randomCompatibleStructure(caseNumber: number, availableSkillIds: string[], diverse = false, probe?: string) {
  const allowed = new Set(availableSkillIds);
  const unique = new Map<string, typeof library[number]>();
  for (const entry of diverse ? diverseLibrary : library) {
    const key = entry.skillOrder.join("|");
    if (entry.skillOrder.every(skill => allowed.has(skill)) && !unique.has(key)) unique.set(key, entry);
  }
  const pool = [...unique.values()];
  const seed = diverse ? `week5-diverse-v1:${caseNumber}:${probe ?? "anchor"}` : `week5-coverage-v1:${caseNumber}`;
  const draw = createHash("sha256").update(seed).digest().readUInt32BE(0);
  return { seed, pool, chosen: pool.length ? pool[draw % pool.length] : null };
}
