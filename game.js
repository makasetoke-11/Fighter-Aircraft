const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resize);
resize();

// 6機種のステータス＆武装データ
const AIRCRAFTS = [
  {
    id: 'F22', name: 'F-22 Raptor', role: '制空ステルス戦闘機',
    speed: 6.2, turn: 0.08, hp: 110, gunRate: 90, mslCount: 2, color: '#8fa3b0',
    desc: 'バランス最強・高機動・2連ミサイル'
  },
  {
    id: 'F35A', name: 'F-35A Lightning II', role: '最新鋭マルチロール機',
    speed: 5.5, turn: 0.075, hp: 115, gunRate: 110, mslCount: 3, color: '#6c7a89',
    desc: '高性能センサー・3連誘導ミサイル'
  },
  {
    id: 'Su27', name: 'Su-27 Flanker', role: '重戦闘機・コブラ機動',
    speed: 6.0, turn: 0.105, hp: 105, gunRate: 95, mslCount: 2, color: '#5c97bf',
    desc: '圧倒的な旋回性能で敵の背後を取る'
  },
  {
    id: 'SR71', name: 'SR-71 Blackbird', role: 'マッハ3超音速偵察機',
    speed: 8.8, turn: 0.045, hp: 90, gunRate: 130, mslCount: 1, color: '#22262e',
    desc: '圧倒的スピード！敵弾を振り切る'
  },
  {
    id: 'A10', name: 'A-10 Thunderbolt II', role: '対地攻撃・重装甲機',
    speed: 4.3, turn: 0.065, hp: 180, gunRate: 45, mslCount: 2, color: '#6b705c',
    desc: '超重装甲＆30mmガトリング砲の嵐'
  },
  {
    id: 'B2', name: 'B-2 Spirit', role: 'ステルス戦略爆撃機',
    speed: 4.8, turn: 0.05, hp: 150, gunRate: 160, mslCount: 6, color: '#343a40',
    desc: '全翼機・6発同時広範囲ミサイル爆撃'
  }
];

// 機体選択カードの生成
const listEl = document.getElementById('aircraft-list');
AIRCRAFTS.forEach(ac => {
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <h3>${ac.name}</h3>
    <span class="role">${ac.role}</span>
    <div class="stat">
      速度: ${'★'.repeat(Math.round(ac.speed / 1.8))}<br>
      旋回: ${'★'.repeat(Math.round(ac.turn * 45))}<br>
      装甲: ${ac.hp} / 武装: ${ac.desc}
    </div>
  `;
  card.onclick = () => startGame(ac);
  listEl.appendChild(card);
});

let selectedAC, player, bullets, missiles, enemies, particles, clouds, keys;
let score, lastGun, lastMsl, mslCooldown = 2500, isPlaying = false, touchTarget = null, firingGun = false;

function startGame(ac) {
  selectedAC = ac;
  document.getElementById('hangar').style.display = 'none';
  document.getElementById('hud').style.display = 'flex';
  document.getElementById('controls').style.display = 'flex';
  document.getElementById('hud-name').textContent = ac.name;

  player = {
    x: canvas.width / 2, y: canvas.height / 2,
    angle: -Math.PI / 2, hp: ac.hp, maxHp: ac.hp
  };
  bullets = []; missiles = []; enemies = []; particles = []; clouds = [];
  for (let i = 0; i < 18; i++) {
    clouds.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 40 + Math.random() * 80 });
  }
  keys = {}; score = 0; lastGun = 0; lastMsl = -mslCooldown;
  isPlaying = true;
  requestAnimationFrame(loop);
}

// 入力イベント
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('pointerdown', e => {
  if (!isPlaying) return;
  touchTarget = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', e => {
  if (touchTarget) touchTarget = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => touchTarget = null);

document.getElementById('btn-gun').addEventListener('pointerdown', e => { e.stopPropagation(); firingGun = true; });
window.addEventListener('pointerup', () => firingGun = false);
document.getElementById('btn-msl').addEventListener('pointerdown', e => { e.stopPropagation(); fireMissile(); });

// 機体ごとのシルエット描画関数
function drawAircraftShape(ctx, id, color, isPlayer) {
  ctx.fillStyle = color;
  ctx.strokeStyle = isPlayer ? '#00ffcc' : '#ff4444';
  ctx.lineWidth = 1.5;
  ctx.beginPath();

  if (id === 'B2') {
    ctx.moveTo(22, 0); ctx.lineTo(-10, 32); ctx.lineTo(-18, 22);
    ctx.lineTo(-10, 10); ctx.lineTo(-18, 0); ctx.lineTo(-10, -10);
    ctx.lineTo(-18, -22); ctx.lineTo(-10, -32);
  } else if (id === 'SR71') {
    ctx.moveTo(30, 0); ctx.lineTo(5, 6); ctx.lineTo(-22, 16);
    ctx.lineTo(-26, 12); ctx.lineTo(-20, 4); ctx.lineTo(-28, 0);
    ctx.lineTo(-20, -4); ctx.lineTo(-26, -12); ctx.lineTo(-22, -16);
    ctx.lineTo(5, -6);
  } else if (id === 'A10') {
    ctx.moveTo(22, 0); ctx.lineTo(6, 5); ctx.lineTo(4, 28);
    ctx.lineTo(-4, 28); ctx.lineTo(-6, 5); ctx.lineTo(-22, 10);
    ctx.lineTo(-24, 0); ctx.lineTo(-22, -10); ctx.lineTo(-6, -5);
    ctx.lineTo(-4, -28); ctx.lineTo(4, -28); ctx.lineTo(6, -5);
  } else if (id === 'Su27') {
    ctx.moveTo(26, 0); ctx.lineTo(4, 6); ctx.lineTo(-14, 22);
    ctx.lineTo(-18, 18); ctx.lineTo(-12, 6); ctx.lineTo(-24, 9);
    ctx.lineTo(-20, 0); ctx.lineTo(-24, -9); ctx.lineTo(-12, -6);
    ctx.lineTo(-18, -18); ctx.lineTo(-14, -22); ctx.lineTo(4, -6);
  } else {
    ctx.moveTo(24, 0); ctx.lineTo(6, 6); ctx.lineTo(-10, 20);
    ctx.lineTo(-16, 15); ctx.lineTo(-12, 6); ctx.lineTo(-22, 11);
    ctx.lineTo(-20, 0); ctx.lineTo(-22, -11); ctx.lineTo(-12, -6);
    ctx.lineTo(-16, -15); ctx.lineTo(-10, -20); ctx.lineTo(6, -6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#00ffff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function fireMissile() {
  const now = performance.now();
  if (now - lastMsl < mslCooldown) return;
  lastMsl = now;

  const count = selectedAC.mslCount;
  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) / 2) * 0.25;
    let target = enemies[i % enemies.length] || null;
    missiles.push({
      x: player.x, y: player.y,
      angle: player.angle + spread,
      speed: selectedAC.speed + 3.5,
      target: target, life: 160
    });
  }
}

function spawnExplosion(x, y, color, count = 15) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 1 + Math.random() * 4;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 25, color });
  }
}

function loop(now) {
  if (!isPlaying) return;

  ctx.fillStyle = '#0a192f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(0, 255, 204, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
  for (let y = 0; y < canvas.height; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

  let turning = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) turning = -1;
  if (keys['ArrowRight'] || keys['KeyD']) turning = 1;
  if (touchTarget) {
    const desired = Math.atan2(touchTarget.y - player.y, touchTarget.x - player.x);
    let diff = desired - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    turning = Math.max(-1, Math.min(1, diff * 3));
  }
  player.angle += turning * selectedAC.turn;

  const vx = Math.cos(player.angle) * selectedAC.speed;
  const vy = Math.sin(player.angle) * selectedAC.speed;
  player.x = (player.x + vx + canvas.width) % canvas.width;
  player.y = (player.y + vy + canvas.height) % canvas.height;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  clouds.forEach(c => {
    c.x = (c.x - vx * 0.6 + canvas.width) % canvas.width;
    c.y = (c.y - vy * 0.6 + canvas.height) % canvas.height;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  });

  particles.push({
    x: player.x - Math.cos(player.angle) * 20,
    y: player.y - Math.sin(player.angle) * 20,
    vx: -vx * 0.2 + (Math.random() - 0.5),
    vy: -vy * 0.2 + (Math.random() - 0.5),
    life: 10, color: selectedAC.id === 'SR71' ? '#00ffff' : '#ffaa00'
  });

  if ((keys['Space'] || firingGun) && now - lastGun > selectedAC.gunRate) {
    lastGun = now;
    const spread = (Math.random() - 0.5) * (selectedAC.id === 'A10' ? 0.12 : 0.04);
    bullets.push({
      x: player.x + Math.cos(player.angle) * 22,
      y: player.y + Math.sin(player.angle) * 22,
      vx: Math.cos(player.angle + spread) * 14,
      vy: Math.sin(player.angle + spread) * 14,
      isPlayer: true, life: 60
    });
  }

  if (keys['KeyM']) fireMissile();

  if (enemies.length < 4 + Math.floor(score / 1000) && Math.random() < 0.025) {
    const edge = Math.floor(Math.random() * 4);
    let ex = edge === 0 ? 0 : edge === 1 ? canvas.width : Math.random() * canvas.width;
    let ey = edge === 2 ? 0 : edge === 3 ? canvas.height : Math.random() * canvas.height;
    enemies.push({
      x: ex, y: ey, angle: Math.random() * Math.PI * 2,
      speed: 3.5 + Math.random() * 1.5, hp: 30, lastShot: 0
    });
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx; b.y += b.vy; b.life--;
    ctx.fillStyle = b.isPlayer ? '#ffff00' : '#ff3366';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.isPlayer ? 3 : 4, 0, Math.PI * 2); ctx.fill();
    if (b.life <= 0) bullets.splice(i, 1);
  }

  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i];
    if (m.target && enemies.includes(m.target)) {
      const desired = Math.atan2(m.target.y - m.y, m.target.x - m.x);
      let diff = desired - m.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.angle += Math.max(-0.12, Math.min(0.12, diff));
    }
    m.x += Math.cos(m.angle) * m.speed;
    m.y += Math.sin(m.angle) * m.speed;
    m.life--;
    particles.push({ x: m.x, y: m.y, vx: 0, vy: 0, life: 12, color: '#ffffff' });

    ctx.fillStyle = '#ff4444';
    ctx.beginPath(); ctx.arc(m.x, m.y, 4.5, 0, Math.PI * 2); ctx.fill();
    if (m.life <= 0) missiles.splice(i, 1);
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const desired = Math.atan2(player.y - e.y, player.x - e.x);
    let diff = desired - e.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.angle += Math.max(-0.04, Math.min(0.04, diff));
    e.x = (e.x + Math.cos(e.angle) * e.speed + canvas.width) % canvas.width;
e.y = (e.y + Math.sin(e.angle) * e.speed + canvas.height) % canvas.height;
if (Math.abs(diff) < 0.3 && now - e.lastShot > 1400) {
e.lastShot = now;
bullets.push({
x: e.x, y: e.y,
vx: Math.cos(e.angle) * 7, vy: Math.sin(e.angle) * 7,
isPlayer: false, life: 90
});
}
ctx.save();
ctx.translate(e.x, e.y);
ctx.rotate(e.angle);
drawAircraftShape(ctx, 'Su27', '#882233', false);
ctx.restore();
ctx.strokeStyle = 'rgba(255, 68, 68, 0.6)';
ctx.strokeRect(e.x - 18, e.y - 18, 36, 36);
for (let j = bullets.length - 1; j >= 0; j--) {
const b = bullets[j];
if (b.isPlayer && Math.hypot(e.x - b.x, e.y - b.y) < 22) {
bullets.splice(j, 1);
e.hp -= (selectedAC.id === 'A10' ? 15 : 10);
spawnExplosion(b.x, b.y, '#ffaa00', 4);
}
}
for (let j = missiles.length - 1; j >= 0; j--) {
const m = missiles[j];
if (Math.hypot(e.x - m.x, e.y - m.y) < 32) {
missiles.splice(j, 1);
e.hp -= 50;
spawnExplosion(m.x, m.y, '#ff4444', 20);
}
}
if (e.hp <= 0) {
spawnExplosion(e.x, e.y, '#ff6600', 25);
enemies.splice(i, 1);
score += 200;
}
}
for (let i = bullets.length - 1; i >= 0; i--) {
const b = bullets[i];
if (!b.isPlayer && Math.hypot(player.x - b.x, player.y - b.y) < 16) {
bullets.splice(i, 1);
player.hp -= 12;
spawnExplosion(player.x, player.y, '#ff0000', 10);
}
}
ctx.save();
ctx.translate(player.x, player.y);
ctx.rotate(player.angle);
drawAircraftShape(ctx, selectedAC.id, selectedAC.color, true);
ctx.restore();
for (let i = particles.length - 1; i >= 0; i--) {
const p = particles[i];
p.x += p.vx; p.y += p.vy; p.life--;
ctx.fillStyle = p.color;
ctx.globalAlpha = p.life / 25;
ctx.fillRect(p.x, p.y, 3, 3);
if (p.life <= 0) particles.splice(i, 1);
}
ctx.globalAlpha = 1.0;
document.getElementById('hud-hp').textContent = Math.max(0, Math.ceil((player.hp / player.maxHp) * 100));
document.getElementById('hud-score').textContent = score;
document.getElementById('hud-spd').textContent = Math.floor(selectedAC.speed * 240);
const mslReady = now - lastMsl >= mslCooldown;
const mslEl = document.getElementById('hud-msl');
mslEl.textContent = mslReady ? 'READY [M]' : 'RELOADING...';
mslEl.style.color = mslReady ? '#00ffcc' : '#ff4444';
if (player.hp <= 0) {
isPlaying = false;
alert(撃墜されました！\n機体: ${selectedAC.name}\n最終スコア: ${score});
document.getElementById('hangar').style.display = 'flex';
document.getElementById('hud').style.display = 'none';
document.getElementById('controls').style.display = 'none';
return;
}
requestAnimationFrame(loop);
}