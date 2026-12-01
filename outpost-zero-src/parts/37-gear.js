/* ---------- loadouts, perks and grenades, as in Warzone ----------
   You keep up to six named loadouts. Each has a primary and a secondary (with
   their mods and skins), three perks - one from each column - a lethal and a
   tactical. The one picked is the one you spawn with, and a workbench lets you
   switch mid-match.

   The global `loadout` (the two gun slots the rest of the game reads) is the
   picked loadout's own slots array, so everything that edits guns edits it. */

const MAX_LOADOUTS = 6;
const PERKS = {
  doubletime: { tier: 0, name: 'Double Time', desc: 'Tactical sprint lasts twice as long; crouch-walk faster' },
  scavenger: { tier: 0, name: 'Scavenger', desc: 'Every kill refills a magazine, and sometimes gives a plate' },
  steady: { tier: 0, name: 'Steady Hands', desc: 'Hip fire spreads a quarter less' },
  ghost: { tier: 1, name: 'Ghost', desc: 'Bots only spot you from much closer' },
  fasthands: { tier: 1, name: 'Fast Hands', desc: 'Reload and plate up 30% faster' },
  coldblood: { tier: 1, name: 'Cold-Blooded', desc: 'Bots take longer to react to you' },
  amped: { tier: 2, name: 'Amped', desc: 'Switch guns twice as fast' },
  hardened: { tier: 2, name: 'Battle Hardened', desc: 'Half damage from the zone; stuns wear off sooner' },
  quickfix: { tier: 2, name: 'Quick Fix', desc: 'Health starts coming back sooner, and faster' },
};
const PERK_TIERS = [0, 1, 2].map(t => Object.keys(PERKS).filter(k => PERKS[k].tier === t));
const LETHALS = {
  frag: { name: 'Frag grenade', desc: 'Bounces, then blows after 1.5 s', fuse: 1.5, stick: false, dmg: 130, r: 7, col: 0x3f4a2e },
  semtex: { name: 'Semtex', desc: 'Sticks where it lands, blows after 1.1 s', fuse: 1.1, stick: true, dmg: 115, r: 6, col: 0x9a8a3a },
};
const TACTICALS = {
  smoke: { name: 'Smoke grenade', desc: 'A cloud nobody can see through, for about ten seconds', fuse: 1.0, col: 0x8d969c },
  stun: { name: 'Stun grenade', desc: 'Bots close by are dazed and cannot shoot for 3 s', fuse: 1.2, col: 0xc9cdd0 },
};
function cleanPreset(p, i) {
  p = p && typeof p === 'object' ? p : {};
  const slots = Array.isArray(p.slots) ? p.slots : [];
  return {
    n: String(p.n || '').replace(/[^\w .\-!'#]/g, '').trim().slice(0, 18) || 'Loadout ' + (i + 1),
    slots: [cleanSlot(slots[0], 'vk7'), cleanSlot(slots[1], 'longshot')],
    perks: [0, 1, 2].map(t => PERKS[p.perks && p.perks[t]] && PERKS[p.perks[t]].tier === t ? p.perks[t] : PERK_TIERS[t][t === 1 ? 1 : 0]),
    lethal: LETHALS[p.lethal] ? p.lethal : 'frag',
    tactical: TACTICALS[p.tactical] ? p.tactical : 'smoke',
  };
}
let loadouts = (store.get('loadouts', null) || []).slice(0, MAX_LOADOUTS).map(cleanPreset);
if (!loadouts.length) loadouts = [cleanPreset({ n: 'Loadout 1', slots: loadout }, 0)];
let activeLo = clamp(store.get('loadoutActive', 0) | 0, 0, loadouts.length - 1);
loadout = loadouts[activeLo].slots;
function saveLoadoutSets() { loadouts[activeLo].slots = loadout; store.set('loadouts', loadouts); store.set('loadoutActive', activeLo); }
function setActiveLoadout(i) { saveLoadoutSets(); activeLo = clamp(i, 0, loadouts.length - 1); loadout = loadouts[activeLo].slots; saveLoadoutSets(); }
function newLoadout() {
  if (loadouts.length >= MAX_LOADOUTS) return false;
  saveLoadoutSets();
  const base = loadouts[activeLo];
  loadouts.push(cleanPreset({ n: 'Loadout ' + (loadouts.length + 1), slots: JSON.parse(JSON.stringify(base.slots)), perks: base.perks, lethal: base.lethal, tactical: base.tactical }, loadouts.length));
  setActiveLoadout(loadouts.length - 1); return true;
}
function deleteLoadout() {
  if (loadouts.length <= 1) return false;
  loadouts.splice(activeLo, 1); activeLo = Math.min(activeLo, loadouts.length - 1); loadout = loadouts[activeLo].slots; saveLoadoutSets(); return true;
}
const perkOn = id => { const L = loadouts[activeLo]; return !!L && L.perks.includes(id); };
const plateTime = () => PLATE_TIME * (perkOn('fasthands') ? 0.7 : 1);

/* ---------- grenades ---------- */
const gear = { lethal: 1, tactical: 1 };
function resetGear() { gear.lethal = 1; gear.tactical = 1; }
const nades = [], smokes = [];
const nadeGeo = new THREE.CylinderGeometry(.055, .06, .13, 10), nadeMats = {}, smokeGeo = new THREE.SphereGeometry(1, 16, 12);
const nadeMat = c => nadeMats[c] || (nadeMats[c] = new THREE.MeshPhongMaterial({ color: c, shininess: 30 }));
const _nf = new THREE.Vector3(), _nr = new THREE.Vector3();
function throwGear(slot) {
  if (!G.playing || G.paused || G.over || !P.alive || P.veh || P.drop) return;
  if (gear[slot] <= 0) { toast(slot === 'lethal' ? 'NO LETHAL LEFT' : 'NO TACTICAL LEFT'); return; }
  const L = loadouts[activeLo], kind = slot === 'lethal' ? L.lethal : L.tactical, def = slot === 'lethal' ? LETHALS[kind] : TACTICALS[kind];
  gear[slot]--;
  camera.getWorldDirection(_nf);
  _nr.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const m = new THREE.Mesh(nadeGeo, nadeMat(def.col)); m.castShadow = true;
  m.position.copy(camera.position).addScaledVector(_nf, .6).addScaledVector(_nr, .18); m.position.y -= .12;
  scene.add(m);
  const vel = _nf.clone().multiplyScalar(17).add(new THREE.Vector3(P.vel.x * .5, 3.2, P.vel.z * .5));
  nades.push({ m, vel, t: 0, fuse: def.fuse, kind, slot, stick: !!def.stick, stuck: false, spin: R(6, 12) });
  if (AC) noiseHit(AC.currentTime, 900, .12, .18, 'bandpass');
  kick = Math.max(kick, .5);
}
const _np = new THREE.Vector3();
function updateNades(dt) {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i], p = n.m.position; n.t += dt;
    if (!n.stuck) {
      _np.copy(p);
      n.vel.y -= 18 * dt; p.addScaledVector(n.vel, dt);
      n.m.rotation.x += n.spin * dt; n.m.rotation.z += n.spin * .6 * dt;
      let hit = false;
      for (const b of world.boxes) if (p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ && p.y > b.minY && p.y < b.maxY) { hit = true; break; }
      if (hit) { p.copy(_np); if (n.stick) n.stuck = true; else { n.vel.x *= -0.35; n.vel.z *= -0.35; n.vel.y *= 0.5; } }
      const g = groundAt(p.x, p.z, p.y + .4) + .06;
      if (p.y < g) {
        p.y = g;
        if (n.stick) n.stuck = true;
        else { n.vel.y = Math.abs(n.vel.y) > 1.5 ? -n.vel.y * 0.32 : 0; n.vel.x *= 0.62; n.vel.z *= 0.62; if (Math.abs(n.vel.y) > 1) sndClick(500); }
      }
    }
    if (n.t >= n.fuse) {
      scene.remove(n.m); nades.splice(i, 1);
      detonate(n.kind, p.clone(), true);
    }
  }
  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i]; s.t += dt;
    const grow = Math.min(1, s.t / 1.2), fade = s.t > 9 ? Math.max(0, 1 - (s.t - 9) / 2.5) : 1;
    s.r = 4.6 * grow * (0.6 + 0.4 * fade);
    s.puffs.forEach((pf, k) => { pf.scale.setScalar(pf.userData.s * (0.3 + 0.7 * grow)); pf.material.opacity = 0.55 * fade; pf.position.y += dt * 0.12 * (k % 3); });
    if (s.t > 11.5) { s.puffs.forEach(pf => { scene.remove(pf); pf.material.dispose(); }); smokes.splice(i, 1); }
  }
  if (P.stunT > 0) P.stunT = Math.max(0, P.stunT - dt);
  updateDmgNums(dt);
}
function clearNades() { dmgNums.forEach(n => { scene.remove(n.sp); n.sp.material.map.dispose(); n.sp.material.dispose(); }); dmgNums.length = 0; nades.forEach(n => scene.remove(n.m)); nades.length = 0; smokes.forEach(s => s.puffs.forEach(pf => { scene.remove(pf); pf.material.dispose(); })); smokes.length = 0; P.stunT = 0; }
// smoke stops sight lines: bots, and the aim assist, cannot see through it
function smokeBlocks(a, b) {
  for (const s of smokes) {
    if (s.r < 1) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1e-6;
    const t = clamp(((s.p.x - a.x) * dx + (s.p.y - a.y) * dy + (s.p.z - a.z) * dz) / L2, 0, 1);
    const qx = a.x + dx * t - s.p.x, qy = a.y + dy * t - s.p.y, qz = a.z + dz * t - s.p.z;
    if (qx * qx + qy * qy + qz * qz < s.r * s.r) return true;
  }
  return false;
}
const _eye = new THREE.Vector3(), _tgt = new THREE.Vector3();
// mine: thrown here, so this browser deals the damage; from someone else online it is only the look
function detonate(kind, p, mine) {
  if (mine && G.mode === 'net') mpSend({ t: 'nade', k: kind, p: [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100] });
  const near = camera.position.distanceTo(p);
  if (kind === 'smoke') {
    const puffs = [];
    for (let k = 0; k < 26; k++) {
      const pf = new THREE.Mesh(smokeGeo, new THREE.MeshLambertMaterial({ color: [0xc4c9cc, 0xb3b9bd, 0xd2d6d8][k % 3], emissive: 0x3a3e42, transparent: true, opacity: .55, depthWrite: false }));
      const a = k / 26 * 6.28 * 2.3, rr = k < 5 ? 0.5 : R(1.2, 3.6);
      pf.position.set(p.x + Math.cos(a) * rr, p.y + R(0.5, 3.6), p.z + Math.sin(a) * rr); pf.userData.s = R(1.8, 3.0);
      scene.add(pf); puffs.push(pf);
    }
    smokes.push({ p: new THREE.Vector3(p.x, p.y + 1.6, p.z), t: 0, r: 0, puffs });
    if (AC && near < 120) noiseHit(AC.currentTime, 700, .3, 1.2, 'lowpass');
    return;
  }
  if (kind === 'stun') {
    const fl = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    fl.position.copy(p).y += .4; scene.add(fl); fx.push({ o: fl, life: .3, max: .3, kind: 'puff', size: 5, rise: 0, sc: scene });
    if (AC && near < 140) { noiseHit(AC.currentTime, 3000, .6, .35, 'highpass'); beep(2600, .25, .08, 'sine'); }
    if (G.mode === 'bots' && mine) for (const b of bots) {
      if (b.dead || b.team === PL.team) continue;
      const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z);
      if (d < 9 && hasLOS(_eye.set(p.x, p.y + .5, p.z), _tgt.set(b.pos.x, b.feet + 1.5, b.pos.z))) b.stunT = 3 * (1 - d / 14);
    }
    // a stun near your own feet dazes you too
    if (P.alive && near < 8 && hasLOS(_eye.set(p.x, p.y + .5, p.z), camera.position)) P.stunT = (perkOn('hardened') ? 1.2 : 2.4) * (1 - near / 10);
    return;
  }
  // frag and semtex
  const def = LETHALS[kind];
  const fl = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: .95, depthWrite: false }));
  fl.position.copy(p).y += .5; scene.add(fl); fx.push({ o: fl, life: .35, max: .35, kind: 'puff', size: 4.2, rise: 0, sc: scene });
  for (let k = 0; k < 5; k++) puff(new THREE.Vector3(p.x + R(-1, 1), p.y + R(.3, 1.6), p.z + R(-1, 1)), [0x4a4744, 0x5c5854, 0x6e6a64][k % 3], R(1.6, 2.6), R(1, 1.6), .8);
  for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(shardGeo, pm(0x2e2c28)); const s = R(.04, .09); m.scale.setScalar(s); m.position.copy(p).y += .3; scene.add(m); fx.push({ o: m, life: .9, max: .9, kind: 'shard', v: new THREE.Vector3(R(-6, 6), R(3, 8), R(-6, 6)), spin: new THREE.Vector3(R(-9, 9), R(-9, 9), R(-9, 9)), s, sc: scene }); }
  if (AC && near < 200) { const v = clamp(1.2 - near / 160, .15, 1); noiseHit(AC.currentTime, 160, .9 * v, .7, 'lowpass'); noiseHit(AC.currentTime, 900, .35 * v, .25, 'bandpass'); beep(55, .4, .25 * v, 'sine'); }
  if (near < 14) { landDip = Math.max(landDip, .18 * (1 - near / 14)); padRumble(1, .8, 260); }
  if (!mine) return;
  _eye.set(p.x, p.y + .45, p.z);
  if (G.mode === 'bots') {
    for (const b of bots) {
      if (b.dead || b.team === PL.team) continue;
      const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z, (b.feet + 1) - p.y);
      if (d < def.r && hasLOS(_eye, _tgt.set(b.pos.x, b.feet + 1.2, b.pos.z))) b.damage(def.dmg * (1 - d / def.r), false, PL);
    }
  } else if (G.mode === 'net' && MP.avatars) {
    for (const av of MP.avatars.values()) {
      if (!av.alive || av.team === MP.team) continue;
      const d = Math.hypot(av.pos.x - p.x, av.pos.z - p.z, (av.feet + 1) - p.y);
      if (d < def.r && hasLOS(_eye, _tgt.set(av.pos.x, av.feet + 1.2, av.pos.z))) mpSend({ t: 'hit', v: av.id, d: Math.round(def.dmg * (1 - d / def.r)), h: 0 });
    }
  }
  // your own grenade can hurt you too, as in Warzone
  const dp = Math.hypot(P.pos.x - p.x, P.pos.z - p.z, (P.feet + 1) - p.y);
  if (P.alive && dp < def.r && hasLOS(_eye, _tgt.set(P.pos.x, P.feet + 1.2, P.pos.z))) hurt(def.dmg * 0.7 * (1 - dp / def.r), p.clone(), 'nade');
}

/* ---------- damage numbers, on the practice range ---------- */
const dmgNums = [];
function dmgNumber(p, n, head, killed) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  x.font = '700 42px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.75)';
  const t = String(Math.round(n)); x.strokeText(t, 64, 34); x.fillStyle = killed ? '#ff5c4d' : head ? '#ffd447' : '#ffffff'; x.fillText(t, 64, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false }));
  const d = camera.position.distanceTo(p); sp.scale.set(.45 + d * .028, .22 + d * .014, 1);
  sp.position.copy(p); sp.position.x += R(-.15, .15); sp.position.y += .15; sp.renderOrder = 6; scene.add(sp);
  dmgNums.push({ sp, t: 0, d });
}
function updateDmgNums(dt) {
  for (let i = dmgNums.length - 1; i >= 0; i--) {
    const n = dmgNums[i]; n.t += dt;
    n.sp.position.y += dt * (0.6 + n.d * 0.012); n.sp.material.opacity = Math.max(0, 1 - n.t / 0.9);
    if (n.t > 0.9) { scene.remove(n.sp); n.sp.material.map.dispose(); n.sp.material.dispose(); dmgNums.splice(i, 1); }
  }
}
