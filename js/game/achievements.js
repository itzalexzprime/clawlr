// Silly achievements, each earned once. Stats are plain running totals.
const badge = (id, title, text, stat, atLeast) => ({ id, title, text, stat, atLeast });

export const ACHIEVEMENTS = [
  badge('born', 'It lives', 'Taught a creature of your own.', 'trainedOwn', 1),
  badge('face', 'Face first', 'A creature met the ground nose first.', 'faceplants', 1),
  badge('turtle', 'Turtle mode', 'Ended up upside down.', 'flips', 1),
  badge('moonwalk', 'Moonwalker', 'Travelled backwards with confidence.', 'backwards', 1),
  badge('bird', 'Basically a bird', 'Stayed airborne for a suspicious time.', 'bigAirs', 1),
  badge('ten', 'Ten whole metres', 'Walked 10 m in one training trial.', 'bestDistance', 10),
  badge('school', 'Lifelong learner', 'Trained 100 generations in total.', 'generations', 100),
  badge('flag', 'Planted', 'Reached your first flag.', 'flags', 1),
  badge('tour', 'World tour', 'Finished all four worlds.', 'worldsFinished', 4),
  badge('toys', 'Interior decorator', 'Placed 10 toys in the sandbox.', 'toys', 10),
  badge('crowd', 'Full house', 'Kept 5 creatures in the zoo.', 'zooSize', 5),
  badge('friend', 'Pen pal', "Imported a friend's creature.", 'imports', 1),
];

// Returns the ids newly earned by these stats.
export function newAchievements(stats, have) {
  return ACHIEVEMENTS
    .filter((a) => !have.includes(a.id) && (stats[a.stat] || 0) >= a.atLeast)
    .map((a) => a.id);
}
