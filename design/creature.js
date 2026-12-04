// A scripted (not simulated) walking pose, shared by all five looks.

// Returns joints and links in "creature units"; y grows downward, feet rest near y = 0.
export function pose(t, still = false) {
  const phase = still ? 0.9 : t * 3.2;
  const bob = still ? 0 : Math.sin(phase * 2) * 3;
  const hip = { x: -38, y: -62 + bob };
  const chest = { x: 38, y: -66 + (still ? 0 : Math.sin(phase * 2 + 1) * 3) };
  const head = { x: 70, y: -92 + bob * 0.6 };

  const leg = (root, offset, lean) => {
    const s = still ? offset : phase + offset;
    const swing = still ? lean : Math.sin(s) * 20;
    const lift = still ? 0 : Math.max(0, Math.cos(s)) * 14;
    const foot = { x: root.x + swing, y: -lift };
    const knee = { x: (root.x + foot.x) / 2 - 9, y: (root.y + foot.y) / 2 };
    return { knee, foot };
  };

  const backFar = leg(hip, Math.PI, -16);
  const frontFar = leg(chest, 0, -6);
  const backNear = leg(hip, 0, 8);
  const frontNear = leg(chest, Math.PI, 18);

  const bones = [[hip, chest], [chest, head]];
  const farBones = [];
  [backFar, frontFar].forEach((l, i) => {
    const root = i === 0 ? hip : chest;
    farBones.push([root, l.knee], [l.knee, l.foot]);
  });
  bones.push([hip, backNear.knee], [backNear.knee, backNear.foot]);
  bones.push([chest, frontNear.knee], [frontNear.knee, frontNear.foot]);

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const muscles = [
    [mid(hip, chest), mid(hip, backNear.knee)],
    [mid(hip, chest), mid(chest, frontNear.knee)],
    [mid(hip, chest), head],
    [mid(hip, backNear.knee), mid(backNear.knee, backNear.foot)],
    [mid(chest, frontNear.knee), mid(frontNear.knee, frontNear.foot)],
  ];

  const joints = [hip, chest, backNear.knee, frontNear.knee, backFar.knee, frontFar.knee];
  const claws = [backNear.foot, frontNear.foot, backFar.foot, frontFar.foot];
  return { bones, farBones, muscles, joints, claws, head };
}

// Terrain height (downward offset from the base line) shared by the scenes.
export function hill(x) {
  return Math.sin(x * 0.011) * 9 + Math.sin(x * 0.027 + 2) * 4;
}
