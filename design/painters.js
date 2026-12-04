// One painter per look: background, ground and creature drawing.

// Deterministic noise so hand-drawn wobble holds still between "boil" frames.
const noise = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};

function line(g, a, b, width, color) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
}

function dot(g, p, r, fill, stroke, width = 2) {
  g.beginPath();
  g.arc(p.x, p.y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}

function spring(g, a, b, color, width, coils = 7, amp = 4) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const k = i / coils;
    const side = i % 2 ? amp : -amp;
    g.lineTo(a.x + dx * k - (dy / len) * side, a.y + dy * k + (dx / len) * side);
  }
  g.lineTo(b.x, b.y);
  g.stroke();
}

function groundPath(g, w, h, base, scroll, hill) {
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, base + hill(x + scroll));
  g.lineTo(w, h);
  g.closePath();
}

function grid(g, w, h, step, color, scroll = 0) {
  for (let x = -(scroll % step); x < w; x += step) line(g, { x, y: 0 }, { x, y: h }, 1, color);
  for (let y = 0; y < h; y += step) line(g, { x: 0, y }, { x: w, y }, 1, color);
}

const notebook = {
  background({ g, w, h, scroll }) {
    g.fillStyle = '#eef4e6';
    g.fillRect(0, 0, w, h);
    grid(g, w, h, 22, 'rgba(70,130,150,.18)', scroll);
  },
  ground({ g, w, h, base, scroll, hill, boil }) {
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = '#2b2f36';
      g.lineWidth = 1.6;
      g.beginPath();
      for (let x = 0; x <= w + 10; x += 10) {
        const y = base + hill(x + scroll) + noise(x + pass * 9 + boil) * 2.4;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let x = -(scroll % 18); x < w; x += 18) {
      const y = base + hill(x + scroll) + 6;
      line(g, { x, y }, { x: x - 9, y: y + 12 }, 1, 'rgba(43,47,54,.45)');
    }
  },
  creature({ g, p, tint, boil }) {
    const j = (q, i) => ({ x: q.x + noise(i + boil) * 2.5, y: q.y + noise(i + boil + 40) * 2.5 });
    const stroke = (list, color, width) => list.forEach(([a, b], i) => {
      line(g, j(a, i), j(b, i + 7), width, color);
      line(g, j(a, i + 13), j(b, i + 21), width * 0.45, color);
    });
    stroke(p.farBones, 'rgba(31,58,147,.35)', 4);
    p.muscles.forEach(([a, b]) => spring(g, a, b, '#d6402b', 1.5, 9, 3));
    stroke(p.bones, tint || '#1f3a93', 5);
    p.joints.slice(0, 4).forEach((q, i) => dot(g, j(q, i), 5, '#eef4e6', '#1f3a93'));
    p.claws.forEach((q, i) => {
      const c = j(q, i + 3);
      [-7, 0, 7].forEach((d) => line(g, c, { x: c.x + d + 3, y: c.y + 5 }, 2, '#1f3a93'));
    });
    dot(g, j(p.head, 5), 17, '#eef4e6', '#1f3a93', 3.5);
    dot(g, { x: p.head.x + 6, y: p.head.y - 3 }, 3, '#1f3a93');
  },
};

const clayBall = (g, p, r, color) => {
  const shade = g.createRadialGradient(p.x - r * 0.35, p.y - r * 0.45, r * 0.1, p.x, p.y, r);
  shade.addColorStop(0, '#fff2');
  shade.addColorStop(1, '#0004');
  dot(g, p, r, color);
  dot(g, p, r, shade);
};

const clayRod = (g, a, b, width, color) => {
  line(g, a, b, width, 'rgba(59,34,80,.35)');
  line(g, { x: a.x, y: a.y - 1.5 }, { x: b.x, y: b.y - 1.5 }, width - 3, color);
  line(g, { x: a.x - 2, y: a.y - 4 }, { x: b.x - 2, y: b.y - 4 }, width * 0.22, 'rgba(255,255,255,.4)');
};

const clay = {
  background({ g, w, h, scroll, base, hill }) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#6cc4f5');
    sky.addColorStop(1, '#cdeeff');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const span = w + 240;
    [[0.15, 0.18], [0.62, 0.1], [0.9, 0.28]].forEach(([fx, fy]) => {
      const x = ((((fx * span - scroll * 0.2) % span) + span) % span) - 120;
      [[0, 0, 22], [24, -10, 28], [52, 0, 20]].forEach(([dx, dy, r]) => dot(g, { x: x + dx, y: h * fy + dy + 20 }, r, '#fff'));
    });
    g.fillStyle = '#9ad97f';
    groundPath(g, w, h, base - 46, scroll * 0.4 + 300, (x) => hill(x) * 2.6);
    g.fill();
  },
  ground({ g, w, h, base, scroll, hill }) {
    g.fillStyle = '#4fae52';
    groundPath(g, w, h, base, scroll, hill);
    g.fill();
    g.fillStyle = '#a8693f';
    groundPath(g, w, h, base + 16, scroll, hill);
    g.fill();
  },
  creature({ g, p, tint }) {
    const body = tint || '#f26b5b';
    p.farBones.forEach(([a, b]) => clayRod(g, a, b, 13, '#b9483f'));
    p.muscles.forEach(([a, b]) => line(g, a, b, 5, '#ffb3c1'));
    p.bones.forEach(([a, b], i) => clayRod(g, a, b, i === 0 ? 34 : 17, body));
    p.joints.slice(0, 4).forEach((q) => clayBall(g, q, 9, '#ffd35c'));
    p.claws.forEach((q) => clayBall(g, { x: q.x + 3, y: q.y - 2 }, 9, '#3b2250'));
    clayBall(g, p.head, 25, body);
    dot(g, { x: p.head.x + 8, y: p.head.y - 6 }, 8, '#fff');
    dot(g, { x: p.head.x + 10, y: p.head.y - 6 }, 4, '#3b2250');
  },
};

const tank = {
  background({ g, w, h, t, scroll }) {
    const air = g.createLinearGradient(0, 0, 0, h);
    air.addColorStop(0, '#0f3438');
    air.addColorStop(1, '#2b5f55');
    g.fillStyle = air;
    g.fillRect(0, 0, w, h);
    const lamp = g.createRadialGradient(w * 0.6, -30, 10, w * 0.6, -30, h * 1.1);
    lamp.addColorStop(0, 'rgba(242,193,78,.45)');
    lamp.addColorStop(1, 'rgba(242,193,78,0)');
    g.fillStyle = lamp;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) {
      const x = (noise(i) + 0.5) * w;
      const y = (noise(i + 99) + 0.5) * h * 0.8 + Math.sin(t * 0.5 + i) * 6;
      dot(g, { x, y }, 1.4, 'rgba(232,243,230,.35)');
    }
    for (let i = 0; i < 9; i++) {
      const span = w + 80;
      const x = ((((i * 140 - scroll * 0.35) % span) + span) % span) - 40;
      const tall = 60 + (noise(i + 3) + 0.5) * 110;
      g.fillStyle = 'rgba(10,40,36,.55)';
      g.beginPath();
      g.moveTo(x - 12, h);
      g.quadraticCurveTo(x - 20, h - tall, x + Math.sin(t + i) * 6, h - tall - 50);
      g.quadraticCurveTo(x + 18, h - tall, x + 12, h);
      g.fill();
    }
  },
  ground({ g, w, h, base, scroll, hill }) {
    g.fillStyle = '#16302a';
    groundPath(g, w, h, base, scroll, hill);
    g.fill();
    for (let x = -(scroll % 9); x < w; x += 9) {
      const y = base + hill(x + scroll);
      dot(g, { x, y: y + 2 }, 4 + noise(Math.round((x + scroll) / 9)) * 4, '#5d9c59');
    }
    line(g, { x: 18, y: 14 }, { x: 18, y: h - 30 }, 5, 'rgba(255,255,255,.12)');
    line(g, { x: 32, y: 14 }, { x: 32, y: h * 0.4 }, 2, 'rgba(255,255,255,.1)');
  },
  creature({ g, p, tint }) {
    const skin = tint || '#f2c14e';
    p.farBones.forEach(([a, b]) => line(g, a, b, 8, 'rgba(201,111,155,.45)'));
    g.save();
    g.shadowColor = skin;
    g.shadowBlur = 18;
    p.bones.forEach(([a, b], i) => line(g, a, b, i === 0 ? 24 : 10, skin));
    dot(g, p.head, 21, skin);
    g.restore();
    p.muscles.forEach(([a, b]) => line(g, a, b, 2.5, '#c96f9b'));
    p.joints.slice(0, 4).forEach((q) => dot(g, q, 4.5, '#fff6d8'));
    p.claws.forEach((q) => dot(g, { x: q.x + 3, y: q.y }, 5.5, '#c96f9b'));
    dot(g, { x: p.head.x + 7, y: p.head.y - 4 }, 4.5, '#0f3438');
    dot(g, { x: p.head.x + 8.5, y: p.head.y - 5.5 }, 1.5, '#fff');
  },
};

const blueprint = {
  background({ g, w, h, scroll }) {
    g.fillStyle = '#1d4e9e';
    g.fillRect(0, 0, w, h);
    grid(g, w, h, 16, 'rgba(255,255,255,.07)', scroll);
    grid(g, w, h, 80, 'rgba(255,255,255,.18)', scroll);
  },
  ground({ g, w, h, base, scroll, hill }) {
    g.strokeStyle = '#f4f8ff';
    g.lineWidth = 2;
    groundPath(g, w, h + 4, base, scroll, hill);
    g.stroke();
    for (let x = -(scroll % 80); x < w; x += 80) {
      line(g, { x, y: base + 22 }, { x, y: base + 32 }, 1.5, '#f4f8ff');
      g.fillStyle = '#bcd0f5';
      g.font = '13px Barlow, sans-serif';
      g.fillText(`${Math.round((x + scroll) / 80)} m`, x + 4, base + 36);
    }
  },
  creature({ g, p, tint }) {
    const ink = tint || '#f4f8ff';
    p.farBones.forEach(([a, b]) => line(g, a, b, 2, 'rgba(244,248,255,.35)'));
    p.muscles.forEach(([a, b]) => spring(g, a, b, '#ffb000', 2, 11, 5));
    p.bones.forEach(([a, b]) => {
      line(g, a, b, 9, ink);
      line(g, a, b, 5, '#1d4e9e');
    });
    p.joints.slice(0, 4).forEach((q) => {
      dot(g, q, 7, '#1d4e9e', ink);
      line(g, { x: q.x - 11, y: q.y }, { x: q.x + 11, y: q.y }, 1, ink);
      line(g, { x: q.x, y: q.y - 11 }, { x: q.x, y: q.y + 11 }, 1, ink);
    });
    p.claws.forEach((q) => {
      g.fillStyle = '#ffb000';
      g.beginPath();
      g.moveTo(q.x - 7, q.y - 7);
      g.lineTo(q.x + 11, q.y + 2);
      g.lineTo(q.x - 7, q.y + 2);
      g.fill();
    });
    dot(g, p.head, 18, '#1d4e9e', ink, 2.5);
    dot(g, p.head, 25, null, 'rgba(244,248,255,.35)', 1);
    dot(g, { x: p.head.x + 6, y: p.head.y - 3 }, 4, '#ffb000');
  },
};

const riso = {
  background({ g, w, h, scroll }) {
    g.fillStyle = '#f6f4ee';
    g.fillRect(0, 0, w, h);
    dot(g, { x: w * 0.74, y: h * 0.34 }, Math.min(w, h) * 0.23, '#ffe800');
    for (let y = 8; y < h * 0.55; y += 14) {
      const r = 3.4 * (1 - y / (h * 0.55));
      for (let x = -(scroll % 14); x < w; x += 14) dot(g, { x: x + (y % 28 ? 7 : 0), y }, r, '#7db9e0');
    }
  },
  ground({ g, w, h, base, scroll, hill }) {
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#0078bf';
    groundPath(g, w, h, base, scroll, hill);
    g.fill();
    g.fillStyle = '#ff48b0';
    groundPath(g, w, h, base + 24, scroll * 1.1 + 90, hill);
    g.fill();
    g.restore();
  },
  creature({ g, p, tint }) {
    g.save();
    g.globalCompositeOperation = 'multiply';
    p.farBones.forEach(([a, b]) => line(g, a, b, 10, '#7db9e0'));
    g.translate(4, 3); // deliberate print misregistration
    p.bones.forEach(([a, b], i) => line(g, a, b, i === 0 ? 30 : 14, '#0078bf'));
    dot(g, p.head, 24, '#0078bf');
    g.translate(-4, -3);
    const pink = tint || '#ff48b0';
    p.bones.forEach(([a, b], i) => line(g, a, b, i === 0 ? 30 : 14, pink));
    dot(g, p.head, 24, pink);
    g.restore();
    p.muscles.forEach(([a, b]) => spring(g, a, b, '#ffe800', 3.5, 7, 4));
    p.joints.slice(0, 4).forEach((q) => dot(g, q, 5, '#f6f4ee', '#1b1b3a'));
    p.claws.forEach((q) => {
      g.fillStyle = '#1b1b3a';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 4 : 11;
        const a = (i / 10) * Math.PI * 2;
        g.lineTo(q.x + Math.cos(a) * r, q.y - 3 + Math.sin(a) * r);
      }
      g.fill();
    });
    dot(g, { x: p.head.x + 8, y: p.head.y - 6 }, 8, '#f6f4ee', '#1b1b3a', 2.5);
    dot(g, { x: p.head.x + 10, y: p.head.y - 6 }, 3.5, '#1b1b3a');
  },
};

export const PAINTERS = { notebook, clay, tank, blueprint, riso };
