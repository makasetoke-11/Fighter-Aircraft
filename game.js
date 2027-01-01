const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
window.addEventListener('resize', resize);
resize();

const AIRCRAFTS = [
  { id: 'F22', name: 'F-22 Raptor', role: '制空ステルス戦闘機', speed: 6.2, turn: 0.08, hp: 110, gunRate: 90, mslCount: 2, color: '#8fa3b0', desc: 'バランス最強・2連ミサイル' },
  { id: 'F35A', name: 'F-35A Lightning II', role: '最新鋭マルチロール機', speed: 5.5, turn: 0.075, hp: 115, gunRate: 110, mslCount: 3, color: '#6c7a89', desc: '3連誘導ミサイル搭載' },
  { id: 'Su27', name: 'Su-27 Flanker', role: '重戦闘機・高機動', speed: 6.0, turn: 0.105, hp: 105, gunRate: 95, mslCount: 2, color: '#5c97bf', desc: '圧倒的な旋回性能' },
  { id: 'SR71', name: 'SR-71 Blackbird', role: 'マッハ3超音速偵察機', speed: 8.8, turn: 0.045, hp: 90, gunRate: 130, mslCount: 1, color: '#22262e', desc: '超音速スピードで弾を振り切る' },
  { id: 'A10', name: 'A-10 Thunderbolt II', role: '対地攻撃・重装甲機', speed: 4.3, turn: 0.065, hp: 180, gunRate: 45, mslCount: 2, color: '#6b705c', desc: '重装甲＆30mmガトリング連射' },
  { id: 'B2', name: 'B-2 Spirit', role: 'ステルス戦略爆撃機', speed: 4.8, turn: 0.05, hp: 150, gunRate: 160, mslCount: 6, color: '#343a40', desc: '全翼機・6発同時ミサイル' }
];

const listEl = document.getElementById('aircraft-list');
AIRCRAFTS.forEach(ac => {
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `<h3>${ac.name}</h3><span class="role">${ac.role}</span><div class="stat">速度:${'★'.repeat(Math.round(ac.speed/1.8))} 旋回:${'★'.repeat(Math.round(ac.turn*45))}<br>装甲:${ac.hp} / ${ac.desc}</div>`;
  card.onclick = () => startGame(ac);
  listEl.appendChild(card);
});

let selectedAC, player, bullets, missiles, enemies, particles, clouds, keys = {};
let score = 0, lastGun = 0, lastMsl = -3000, isPlaying = false, touchTarget = null, firingGun = false;

function startGame(ac) {
  selectedAC = ac;
  document.getElementById('hangar').style.display = 'none';
  document.getElementById('hud').style.display = 'flex';
  document.getElementById('controls').style.display = 'flex';
  document.getElementById('hud-name').textContent = ac.name;
  player = { x: canvas.width / 2, y: canvas.height / 2, angle: -Math.PI / 2, hp: ac.hp, maxHp: ac.hp };
  bullets = []; missiles = []; enemies = []; particles = [];
  clouds = Array.from({ length: 15 }, () => ({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 40 + Math.random() * 70 }));
  score = 0; lastGun = 0; lastMsl = -3000; isPlaying = true;
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('pointerdown', e => { if (isPlaying) touchTarget = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointermove', e => { if (touchTarget) touchTarget = { x: e.clientX, y: e.clientY }; });
window.addEventListener('pointerup', () => { touchTarget = null; firingGun = false; });
document.getElementById('btn-gun').addEventListener('pointerdown', e => { e.stopPropagation(); firingGun = true; });
document.getElementById('btn-msl').addEventListener('pointerdown', e => { e.stopPropagation(); fireMissile(); });

function drawPlane(id, color, isPlayer) {
  ctx.fillStyle = color;
  ctx.strokeStyle = isPlayer ? '#00ffcc' : '#ff4444';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (id === 'B2') {
    ctx.moveTo(22,0); ctx.lineTo(-10,32); ctx.lineTo(-18,22); ctx.lineTo(-10,10); ctx.lineTo(-18,0); ctx.lineTo(-10,-10); ctx.lineTo(-18,-22); ctx.lineTo(-10,-32);
  } else if (id === 'SR71') {
    ctx.moveTo(30,0); ctx.lineTo(5,6); ctx.lineTo(-22,16); ctx.lineTo(-26,12); ctx.lineTo(-20,4); ctx.lineTo(-28,0); ctx.lineTo(-20,-4); ctx.lineTo(-26,-12); ctx.lineTo(-22,-16); ctx.lineTo(5,-6);
  } else if (id === 'A10') {
    ctx.moveTo(22,0); ctx.lineTo(6,5); ctx.lineTo(4,28); ctx.lineTo(-4,28); ctx.lineTo(-6,5); ctx.lineTo(-22,10); ctx.lineTo(-24,0); ctx.lineTo(-22,-10); ctx.lineTo(-6,-5); ctx.lineTo(-4,-28); ctx.lineTo(4,-28); ctx.lineTo(6,-5);
  } else {
    ctx.moveTo(25,0); ctx.lineTo(5,6); ctx.lineTo(-12,21); ctx.lineTo(-17,16); ctx.lineTo(-12,6); ctx.lineTo(-23,10); ctx.lineTo(-20,0); ctx.lineTo(-23,-10); ctx.lineTo(-12,-6); ctx.lineTo(-17,-16); ctx.lineTo(-12,-21); ctx.lineTo(5,-6);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#00ffff'; ctx.beginPath(); ctx.ellipse(8, 0, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
}

function fireMissile() {
  const now = performance.now();
  if (now - lastMsl < 2500) return;
  lastMsl = now;
  for (let i = 0; i < selectedAC.mslCount; i++) {
    const spread = (i - (selectedAC.mslCount - 1) / 2) * 0.25;
    missiles.push({ x: player.x, y: player.y, angle: player.angle + spread, speed: selectedAC.speed + 3.5, target: enemies[i % enemies.length] || null, life: 160 });
  }
}

function boom(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 4;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 22, color });
  }
}

function loop(now) {
  if (!isPlaying) return;
  ctx.fillStyle = '#0a192f'; ctx.fillRect(0, 0, canvas.width, canvas.height);

  let turn = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) turn = -1;
  if (keys['ArrowRight'] || keys['KeyD']) turn = 1;
  if (touchTarget) {
    let diff = Math.atan2(touchTarget.y - player.y, touchTarget.x - player.x) - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    turn = Math.max(-1, Math.min(1, diff * 3));
  }
  player.angle += turn * selectedAC.turn;
  const vx = Math.cos(player.angle) * selectedAC.speed, vy = Math.sin(player.angle) * selectedAC.speed;
  player.x = (player.x + vx + canvas.width) % canvas.width;
  player.y = (player.y + vy + canvas.height) % canvas.height;

  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  clouds.forEach(c => {
    c.x = (c.x - vx * 0.6 + canvas.width) % canvas.width; c.y = (c.y - vy * 0.6 + canvas.height) % canvas.height;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  });

  if ((keys['Space'] || firingGun) && now - lastGun > selectedAC.gunRate) {
    lastGun = now;
    const sp = (Math.random() - 0.5) * (selectedAC.id === 'A10' ? 0.12 : 0.04);
    bullets.push({ x: player.x + Math.cos(player.angle) * 20, y: player.y + Math.sin(player.angle) * 20, vx: Math.cos(player.angle + sp) * 14, vy: Math.sin(player.angle + sp) * 14, isP: true, life: 55 });
  }
  if (keys['KeyM']) fireMissile();

  if (enemies.length < 4 + Math.floor(score / 1000) && Math.random() < 0.025) {
    enemies.push({ x: Math.random() < 0.5 ? 0 : canvas.width, y: Math.random() * canvas.height, angle: Math.random() * 6.28, speed: 3.5 + Math.random(), hp: 30, lastShot: 0 });
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.x += b.vx; b.y += b.vy; b.life--;
    ctx.fillStyle = b.isP ? '#ffff00' : '#ff3366'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();
    if (!b.isP && Math.hypot(player.x - b.x, player.y - b.y) < 16) { bullets.splice(i, 1); player.hp -= 12; boom(player.x, player.y, '#ff0000', 8); continue; }
    if (b.life <= 0) bullets.splice(i, 1);
  }

  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i];
    if (m.target && enemies.includes(m.target)) {
      let diff = Math.atan2(m.target.y - m.y, m.target.x - m.x) - m.angle;
      while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      m.angle += Math.max(-0.12, Math.min(0.12, diff));
    }
    m.x += Math.cos(m.angle) * m.speed; m.y += Math.sin(m.angle) * m.speed; m.life--;
    ctx.fillStyle = '#ff4444'; ctx.beginPath(); ctx.arc(m.x, m.y, 4.5, 0, Math.PI * 2); ctx.fill();
    if (m.life <= 0) missiles.splice(i, 1);
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    let diff = Math.atan2(player.y - e.y, player.x - e.x) - e.angle;
    while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    e.angle += Math.max(-0.04, Math.min(0.04, diff));
    e.x = (e.x + Math.cos(e.angle) * e.speed + canvas.width) % canvas.width;
    e.y = (e.y + Math.sin(e.angle) * e.speed + canvas.height) % canvas.height;

    if (Math.abs(diff) < 0.3 && now - e.lastShot > 1500) {
      e.lastShot = now;
      bullets.push({ x: e.x, y: e.y, vx: Math.cos(e.angle) * 7, vy: Math.sin(e.angle) * 7, isP: false, life: 85 });
    }
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle); drawPlane('Su27', '#882233', false); ctx.restore();
    ctx.strokeStyle = 'rgba(255,68,68,0.6)'; ctx.strokeRect(e.x - 18, e.y - 18, 36, 36);

    bullets.forEach((b, bi) => { if (b.isP && Math.hypot(e.x - b.x, e.y - b.y) < 22) { bullets.splice(bi, 1); e.hp -= (selectedAC.id === 'A10' ? 15 : 10); boom(b.x, b.y, '#ffaa00', 4); } });
    missiles.forEach((m, mi) => { if (Math.hypot(e.x - m.x, e.y - m.y) < 32) { missiles.splice(mi, 1); e.hp -= 50; boom(m.x, m.y, '#ff4444', 18); } });
    if (e.hp <= 0) { boom(e.x, e.y, '#ff6600', 22); enemies.splice(i, 1); score += 200; }
  }

  ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.angle); drawPlane(selectedAC.id, selectedAC.color, true); ctx.restore();

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.x += p.vx; p.y += p.vy; p.life--;
    ctx.fillStyle = p.color; ctx.globalAlpha = p.life / 22; ctx.fillRect(p.x, p.y, 3, 3);
    if (p.life <= 0) particles.splice(i, 1);
  }
  ctx.globalAlpha = 1;

  document.getElementById('hud-hp').textContent = Math.max(0, Math.ceil((player.hp / player.maxHp) * 100));
  document.getElementById('hud-score').textContent = score;
  document.getElementById('hud-spd').textContent = Math.floor(selectedAC.speed * 240);
  const ready = now - lastMsl >= 2500;
  const mslEl = document.getElementById('hud-msl');
mslEl.textContent = ready ? 'READY [M]' : 'RELOAD...'; mslEl.style.color = ready ? '#00ffcc' : '#ff4444';
if (player.hp <= 0) {
isPlaying = false; alert(撃墜されました！\n機体: ${selectedAC.name}\nスコア: ${score});
document.getElementById('hangar').style.display = 'flex'; document.getElementById('hud').style.display = 'none'; document.getElementById('controls').style.display = 'none';
return;
}
requestAnimationFrame(loop);
}