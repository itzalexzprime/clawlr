// The Hall of Flops keeps the most dramatic fails, one per creature and kind.
export const MAX_FLOPS = 12;

export function rankFlops(list, candidate) {
  const same = list.find((f) => f.creatureId === candidate.creatureId && f.type === candidate.type);
  if (same && same.drama >= candidate.drama) return list;
  return [...list.filter((f) => f !== same), candidate]
    .sort((a, b) => b.drama - a.drama)
    .slice(0, MAX_FLOPS);
}
