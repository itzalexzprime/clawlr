// Plays a step when a joint newly touches the ground, but not too often.
const GAP = 0.18; // seconds

export function createFootsteps(play) {
  let previous = null;
  let lastTime = 0;
  let lastStep = -GAP;

  return (sim) => {
    const touching = sim.contact.reduce((a, b) => a + b, 0);
    if (sim.time < lastTime) { previous = null; lastStep = -GAP; } // a fresh creature
    lastTime = sim.time;
    if (previous !== null && touching > previous && sim.time - lastStep >= GAP) {
      lastStep = sim.time;
      play('step');
    }
    previous = touching;
  };
}
