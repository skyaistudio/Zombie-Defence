import {
  ArmoredJeepEntity,
  BattleHazard,
  BattleProjectile,
  BattleVfx,
  BattleZombie,
  FloatingDamage,
  LaserBeamEntity,
  TimePhase,
  WallModuleId,
  WeatherType,
} from './types';

export const WALL_Y = 0.865;
export const TUNNEL_Y = 0.175;

export function roadBoundsAtY(y: number): { left: number; right: number; scale: number } {
  const t = Math.max(0, Math.min(1, (y - TUNNEL_Y) / (WALL_Y - TUNNEL_Y)));
  return {
    left: 0.36 - t * 0.17,
    right: 0.64 + t * 0.17,
    scale: 0.68 + t * 0.48,
  };
}

export interface Gen2RenderState {
  bgImg: HTMLImageElement | null;
  time: number;
  phase: TimePhase;
  weather: WeatherType;
  stageTint: string;
  phaseBlend: number; // 0..1 continuous time progress
  wallHp: number;
  maxWallHp: number;
  wallHitFlash: number;
  wallLevels: Record<WallModuleId, number>;
  heroAimAngle: number;
  heroMuzzleFlash: number;
  sentryLeftAngle: number;
  sentryRightAngle: number;
  sentryFlash: number;
  focusTarget: { x: number; y: number } | null;
  zombies: BattleZombie[];
  hazards: BattleHazard[];
  projectiles: BattleProjectile[];
  jeeps: ArmoredJeepEntity[];
  lasers: LaserBeamEntity[];
  vfx: BattleVfx[];
  floatingDmg: FloatingDamage[];
  shake: { x: number; y: number };
}

export function renderGen2Battlefield(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Gen2RenderState
) {
  const unit = w / 420; // reference 420px portrait width

  ctx.save();
  ctx.fillStyle = '#0F1318';
  ctx.fillRect(0, 0, w, h);

  ctx.translate(s.shake.x * unit, s.shake.y * unit);

  // 1. 2.5D PAINTED PORTRAIT BATTLEFIELD MAP
  if (s.bgImg && s.bgImg.complete && s.bgImg.naturalWidth > 0) {
    const imgRatio = s.bgImg.naturalWidth / s.bgImg.naturalHeight;
    const viewRatio = w / Math.max(1, h);
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (viewRatio > imgRatio) {
      dw = w;
      dh = w / imgRatio;
      dy = (h - dh) / 2;
    } else {
      dh = h;
      dw = h * imgRatio;
      dx = (w - dw) / 2;
    }
    ctx.drawImage(s.bgImg, dx, dy, dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#27292D');
    g.addColorStop(1, '#3B352D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Darken tunnel mouth slightly so zombies emerge ominously from the shadows
  const tunnelGrad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.165,
    w * 0.03,
    w * 0.5,
    h * 0.18,
    w * 0.28
  );
  tunnelGrad.addColorStop(0, 'rgba(5, 8, 12, 0.85)');
  tunnelGrad.addColorStop(1, 'rgba(5, 8, 12, 0)');
  ctx.fillStyle = tunnelGrad;
  ctx.fillRect(0, 0, w, h * 0.35);

  // Subtle Military Asphalt Engagement Line (y = 0.48 main rifle firing line)
  const fireLineBounds = roadBoundsAtY(0.48);
  const flY = h * 0.48;
  const flLeft = w * fireLineBounds.left;
  const flRight = w * fireLineBounds.right;
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
  ctx.lineWidth = 1.6 * unit;
  ctx.setLineDash([7 * unit, 6 * unit]);
  ctx.beginPath();
  ctx.moveTo(flLeft + 6 * unit, flY);
  ctx.lineTo(flRight - 6 * unit, flY);
  ctx.stroke();
  ctx.setLineDash([]);
  // Side road pylons marking firing line
  ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.fillRect(flLeft + 2 * unit, flY - 3 * unit, 4 * unit, 6 * unit);
  ctx.fillRect(flRight - 6 * unit, flY - 3 * unit, 4 * unit, 6 * unit);
  ctx.font = `900 ${Math.round(8.5 * unit)}px "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(254, 240, 138, 0.38)';
  ctx.fillText('— 步枪射程拦截线 —', w * 0.5, flY - 4 * unit);
  ctx.restore();

  // 2. GROUND VFX (Fire patches / acid pools beneath units)
  for (const fx of s.vfx) {
    if (fx.kind === 'FIRE_PATCH' || fx.kind === 'ACID_POOL') {
      drawVfx(ctx, w, h, fx, unit);
    }
  }

  // 3. INTERACTIVE ROAD HAZARDS (Explosive Oil Barrels & EMP Power Cells)
  for (const hz of s.hazards) {
    if (!hz.exploded) drawHazard(ctx, w, h, hz, s.time, unit);
  }

  // 4. DEPTH-SORTED ZOMBIES & ARMORED JEEPS (Painter's algorithm by Y)
  const queue: Array<{ y: number; draw: () => void }> = [];
  for (const z of s.zombies) {
    if (z.dead) continue;
    queue.push({ y: z.y, draw: () => drawZombie(ctx, w, h, z, s.time, unit) });
  }
  for (const jeep of s.jeeps) {
    queue.push({ y: jeep.y, draw: () => drawArmoredJeep(ctx, w, h, jeep, s.time, unit) });
  }
  queue.sort((a, b) => a.y - b.y);
  for (const item of queue) item.draw();

  // 5. MODULAR FORTRESS WALL + HERO + DRONE + WALL TURRETS
  drawModularFortressWall(ctx, w, h, s, unit);

  // 6. PROJECTILES & HIGH-ENERGY LASERS
  for (const p of s.projectiles) {
    drawProjectile(ctx, w, h, p, unit);
  }
  for (const laser of s.lasers) {
    drawLaserBeam(ctx, w, h, laser, s.time, unit);
  }

  // 7. ABOVE-UNIT COMBAT VFX
  for (const fx of s.vfx) {
    if (fx.kind !== 'FIRE_PATCH' && fx.kind !== 'ACID_POOL') {
      drawVfx(ctx, w, h, fx, unit);
    }
  }

  // 8. DYNAMIC TIME-OF-DAY ATMOSPHERE + SWEEPING SEARCHLIGHT CONES!
  drawDynamicAtmosphere(ctx, w, h, s, unit);

  // 9. ONE-FINGER DRAG FOCUS RETICLE (High-reward manual target lock!)
  if (s.focusTarget) {
    const fx = s.focusTarget.x * w;
    const fy = s.focusTarget.y * h;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.4 * unit;
    ctx.beginPath();
    ctx.arc(0, 0, 22 * unit, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(s.time * 3);
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2 * unit;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(14 * unit, 0);
      ctx.lineTo(27 * unit, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 10. LAYERED DE-CLUTTERED DAMAGE NUMBERS
  for (const fd of s.floatingDmg) {
    const t = fd.age / fd.duration;
    const alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
    const px = fd.x * w;
    const py = fd.y * h - t * (fd.tier === 'SYNERGY' ? 42 : 24) * unit;
    const fontSize =
      fd.tier === 'SYNERGY' ? 17 * unit : fd.tier === 'CRIT' ? 14.5 * unit : 10.5 * unit;

    ctx.save();
    ctx.globalAlpha = fd.tier === 'NORMAL' ? alpha * 0.72 : alpha;
    ctx.font = `900 ${Math.round(fontSize)}px "Chakra Petch", "Noto Sans SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = (fd.tier === 'SYNERGY' ? 4 : 2.6) * unit;
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.92)';
    ctx.strokeText(fd.text, px, py);
    ctx.fillStyle = fd.color;
    ctx.fillText(fd.text, px, py);
    ctx.restore();
  }

  ctx.restore();
}

function drawDynamicAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Gen2RenderState,
  unit: number
) {
  // Stage-specific ambient color tint (distinguishes Highway / Toxic Harbor / Red Canyon / Frozen Plant)
  if (s.stageTint) {
    ctx.fillStyle = s.stageTint;
    ctx.fillRect(0, 0, w, h);
  }

  // Smooth dynamic lighting overlay based on battle time phase
  if (s.phase === 'DUSK') {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.fillRect(0, 0, w, h);
  } else if (s.phase === 'MIDNIGHT') {
    ctx.fillStyle = 'rgba(11, 22, 46, 0.42)';
    ctx.fillRect(0, 0, w, h);
  } else if (s.phase === 'RED_ALERT') {
    const strobe = 0.08 + 0.09 * Math.abs(Math.sin(s.time * 4.5));
    ctx.fillStyle = 'rgba(15, 18, 36, 0.44)';
    ctx.fillRect(0, 0, w, h);
    const redRim = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, h * 0.62);
    redRim.addColorStop(0, 'rgba(220, 38, 38, 0)');
    redRim.addColorStop(1, `rgba(220, 38, 38, ${strobe + 0.14})`);
    ctx.fillStyle = redRim;
    ctx.fillRect(0, 0, w, h);
  } else if (s.phase === 'DAWN') {
    ctx.fillStyle = 'rgba(253, 186, 116, 0.11)';
    ctx.fillRect(0, 0, w, h);
  }

  // Sweeping Twin Fortress Searchlight Cones during Midnight & Red Alert!
  if (s.phase === 'MIDNIGHT' || s.phase === 'RED_ALERT') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const origins = [
      { x: w * 0.24, y: h * WALL_Y, sweep: -0.22 + Math.sin(s.time * 0.9) * 0.32 },
      { x: w * 0.76, y: h * WALL_Y, sweep: 0.22 + Math.cos(s.time * 0.75) * 0.32 },
    ];
    for (const o of origins) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.sweep);
      const beamLen = h * 0.58;
      const g = ctx.createLinearGradient(0, 0, 0, -beamLen);
      g.addColorStop(0, 'rgba(254, 243, 199, 0.26)');
      g.addColorStop(0.65, 'rgba(254, 243, 199, 0.08)');
      g.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-6 * unit, 0);
      ctx.lineTo(-78 * unit, -beamLen);
      ctx.lineTo(78 * unit, -beamLen);
      ctx.lineTo(6 * unit, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Stage-specific dynamic weather overlay
  ctx.save();
  if (s.weather === 'DUST') {
    for (let i = 0; i < 20; i++) {
      const seed = i * 73.13;
      const px = ((seed * 17.3 + s.time * (16 + (i % 5) * 4)) % (w + 40)) - 20;
      const py = (seed * 29.7 + Math.sin(s.time * 1.1 + i) * 28 + s.time * 9) % (h * 0.88);
      const r = (1.2 + (i % 3) * 0.7) * unit;
      ctx.fillStyle = `rgba(254, 215, 170, ${0.18 + 0.14 * Math.sin(s.time * 2 + i)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (s.weather === 'ACID_RAIN') {
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.34)';
    ctx.lineWidth = 1.35 * unit;
    ctx.beginPath();
    for (let i = 0; i < 42; i++) {
      const seed = i * 41.9;
      const speed = 420 + (i % 6) * 55;
      const rx = (((seed * 23.1 - s.time * 95) % (w + 80)) + w + 80) % (w + 80) - 40;
      const ry = ((seed * 37.3 + s.time * speed) % (h + 60)) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7 * unit, ry + 22 * unit);
    }
    ctx.stroke();
  } else if (s.weather === 'SANDSTORM') {
    for (let i = 0; i < 6; i++) {
      const yBand = ((i * 145 + s.time * 38) % (h + 120)) - 60;
      const g = ctx.createLinearGradient(0, yBand, w, yBand + 40);
      g.addColorStop(0, 'rgba(234, 88, 12, 0)');
      g.addColorStop(0.5, 'rgba(251, 146, 60, 0.09)');
      g.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, yBand, w, 34 * unit);
    }
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.36)';
    ctx.lineWidth = 1.5 * unit;
    ctx.beginPath();
    for (let i = 0; i < 30; i++) {
      const seed = i * 53.7;
      const sx = ((seed * 31.1 + s.time * (280 + (i % 5) * 45)) % (w + 90)) - 45;
      const sy = (seed * 19.3 + s.time * 52) % (h * 0.92);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 24 * unit, sy + 5 * unit);
    }
    ctx.stroke();
  } else if (s.weather === 'BLIZZARD') {
    for (let i = 0; i < 48; i++) {
      const seed = i * 67.3;
      const speedY = 95 + (i % 5) * 28;
      const sx =
        (((seed * 19.7 + Math.sin(s.time * 2.1 + i) * 26 - s.time * 48) % (w + 40)) + w + 40) %
          (w + 40) -
        20;
      const sy = ((seed * 43.1 + s.time * speedY) % (h + 30)) - 15;
      const r = (1.3 + (i % 3) * 0.85) * unit;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(186, 230, 253, 0.65)' : 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHazard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hz: BattleHazard,
  time: number,
  unit: number
) {
  const { scale } = roadBoundsAtY(hz.y);
  const s = unit * scale * Math.min(1, hz.spawnAnim);
  const px = hz.x * w;
  const py = hz.y * h;
  const isOil = hz.kind === 'OIL_BARREL';

  ctx.save();
  ctx.translate(px, py);

  // Subtle pulsing interactive ring so players immediately know it's shootable!
  const pulse = 0.5 + 0.5 * Math.sin(time * 6);
  ctx.strokeStyle = isOil
    ? `rgba(248, 113, 113, ${0.45 + pulse * 0.45})`
    : `rgba(56, 189, 248, ${0.45 + pulse * 0.45})`;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(0, 3 * s, (17 + pulse * 4) * s, (10 + pulse * 2) * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 5 * s, 13 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3D Barrel / EMP Cell body
  ctx.fillStyle = hz.hitFlash > 0 ? '#FFFFFF' : isOil ? '#DC2626' : '#0284C7';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.roundRect(-10 * s, -18 * s, 20 * s, 22 * s, 4 * s);
  ctx.fill();
  ctx.stroke();

  // Top rim ellipse
  ctx.fillStyle = isOil ? '#F87171' : '#7DD3FC';
  ctx.beginPath();
  ctx.ellipse(0, -17 * s, 9.5 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hazard stripe band
  ctx.fillStyle = isOil ? '#FBBF24' : '#E0F2FE';
  ctx.fillRect(-9 * s, -10 * s, 18 * s, 5 * s);

  // Mini label
  ctx.fillStyle = '#0F172A';
  ctx.font = `900 ${Math.round(8 * s)}px "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(isOil ? '爆' : '电', 0, -5 * s);

  // Damage bar if hit
  if (hz.hp < hz.maxHp) {
    const bw = 22 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(-bw / 2, -26 * s, bw, 3.5 * s);
    ctx.fillStyle = isOil ? '#F97316' : '#38BDF8';
    ctx.fillRect(-bw / 2, -26 * s, bw * Math.max(0, hz.hp / hz.maxHp), 3.5 * s);
  }

  ctx.restore();
}

function drawZombie(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  z: BattleZombie,
  time: number,
  unit: number
) {
  const { scale } = roadBoundsAtY(z.y);
  // Larger, more menacing visual presence on the corridor
  const s = unit * scale * 1.24;
  const px = z.x * w;
  const py = z.y * h;
  const stride = Math.sin(z.walkPhase);
  const bob = Math.abs(stride) * 3.2 * s;
  const sway = stride * 0.085;

  ctx.save();
  ctx.translate(px, py);

  // Soft 3D contact shadow anchored to asphalt
  const sr =
    z.type === 'SIEGE_BOSS'
      ? 31
      : z.type === 'FAT_BILE'
        ? 18
        : z.type === 'RIOT_SHIELD'
          ? 16
          : 12;
  const shadowGrad = ctx.createRadialGradient(0, 4 * s, 2 * s, 0, 4 * s, sr * s);
  shadowGrad.addColorStop(0, 'rgba(6, 8, 12, 0.72)');
  shadowGrad.addColorStop(0.7, 'rgba(6, 8, 12, 0.35)');
  shadowGrad.addColorStop(1, 'rgba(6, 8, 12, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 4 * s, sr * s, sr * 0.46 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(sway);

  const outline = '#120F0E';
  const flash = z.hitFlash > 0;
  const iced = z.freezeTimer > 0 || z.chillTimer > 0;

  if (z.type === 'RUNNER') {
    // 1. Articulated Striding Legs (Torn Denim + Boots)
    const leftLegY = stride * 3.2 * s;
    const rightLegY = -stride * 3.2 * s;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.9 * s;
    ctx.fillStyle = flash ? '#FFFFFF' : iced ? '#3B82F6' : '#334155';
    ctx.beginPath();
    ctx.roundRect(-5.8 * s, -4 * s + leftLegY, 4.4 * s, 9.5 * s, 2 * s);
    ctx.roundRect(1.4 * s, -4 * s + rightLegY, 4.4 * s, 9.5 * s, 2 * s);
    ctx.fill();
    ctx.stroke();

    // Reaching clawed zombie arms (outstretched forward toward the wall!)
    const armSwing = stride * 2.5 * s;
    ctx.fillStyle = flash ? '#FFFFFF' : iced ? '#93C5FD' : '#8FA876';
    // Left arm
    ctx.save();
    ctx.translate(-7.5 * s, -11 * s);
    ctx.rotate(0.28 + stride * 0.18);
    ctx.beginPath();
    ctx.roundRect(-2.4 * s, 0, 4.2 * s, 11.5 * s + armSwing * 0.3, 2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Right arm
    ctx.save();
    ctx.translate(7.5 * s, -11 * s);
    ctx.rotate(-0.28 - stride * 0.18);
    ctx.beginPath();
    ctx.roundRect(-1.8 * s, 0, 4.2 * s, 11.5 * s - armSwing * 0.3, 2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Sculpted Tapered Torso with 3D Cylindrical Gradient (Tattered Crimson-Brown Hoodie)
    const torsoGrad = ctx.createLinearGradient(-8 * s, -15 * s, 8 * s, -2 * s);
    if (flash) {
      torsoGrad.addColorStop(0, '#FFFFFF');
      torsoGrad.addColorStop(1, '#E2E8F0');
    } else if (iced) {
      torsoGrad.addColorStop(0, '#93C5FD');
      torsoGrad.addColorStop(1, '#1D4ED8');
    } else {
      torsoGrad.addColorStop(0, '#B45309');
      torsoGrad.addColorStop(0.45, '#7C2D12');
      torsoGrad.addColorStop(1, '#3B1209');
    }
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(-7.8 * s, -14.5 * s);
    ctx.quadraticCurveTo(0, -17 * s, 7.8 * s, -14.5 * s);
    ctx.lineTo(5.8 * s, -2.5 * s);
    ctx.lineTo(-5.8 * s, -2.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Torn shirt blood/rib detail
    if (!flash) {
      ctx.fillStyle = iced ? '#BAE6FD' : '#450A0A';
      ctx.beginPath();
      ctx.moveTo(-2.5 * s, -11 * s);
      ctx.lineTo(2.5 * s, -9 * s);
      ctx.lineTo(0.5 * s, -4.5 * s);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Gaunt Volumetric Skull Head + Wild Hair + Glowing Eyes + Snapping Jaw
    const headGrad = ctx.createRadialGradient(-2.2 * s, -22.5 * s, 1 * s, 0, -20.5 * s, 8 * s);
    headGrad.addColorStop(0, flash ? '#FFFFFF' : iced ? '#E0F2FE' : '#C5D8A4');
    headGrad.addColorStop(0.65, flash ? '#FFFFFF' : iced ? '#60A5FA' : '#7E9663');
    headGrad.addColorStop(1, flash ? '#E2E8F0' : iced ? '#1E40AF' : '#3F522E');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, -20.5 * s, 6.8 * s, 7.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jagged dark hair tufts on crown
    if (!flash) {
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.moveTo(-6.2 * s, -23 * s);
      ctx.lineTo(-4 * s, -28.5 * s);
      ctx.lineTo(-1 * s, -25.8 * s);
      ctx.lineTo(2.2 * s, -29 * s);
      ctx.lineTo(5.8 * s, -23.5 * s);
      ctx.quadraticCurveTo(0, -25 * s, -6.2 * s, -23 * s);
      ctx.fill();

      // Sunken glowing red predator eyes
      ctx.fillStyle = '#1C090A';
      ctx.beginPath();
      ctx.ellipse(-2.5 * s, -19.5 * s, 2 * s, 1.5 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(2.5 * s, -19.5 * s, 2 * s, 1.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FF3B5C';
      ctx.beginPath();
      ctx.arc(-2.5 * s, -19.5 * s, 1.15 * s, 0, Math.PI * 2);
      ctx.arc(2.5 * s, -19.5 * s, 1.15 * s, 0, Math.PI * 2);
      ctx.fill();

      // Open snapping jaw with jagged fangs
      ctx.fillStyle = '#450A0A';
      ctx.beginPath();
      ctx.ellipse(0, -15.6 * s, 3.2 * s, 1.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-2 * s, -16.6 * s, 1.1 * s, 1.2 * s);
      ctx.fillRect(0.9 * s, -16.6 * s, 1.1 * s, 1.2 * s);
    }
  } else if (z.type === 'FAT_BILE') {
    // Bulky Toxic Brute with Stomping Legs, Pulsing Acid Pustules & Dripping Claws
    const stompL = stride * 2.5 * s;
    const stompR = -stride * 2.5 * s;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2 * s;
    ctx.fillStyle = flash ? '#FFFFFF' : '#292524';
    ctx.beginPath();
    ctx.roundRect(-9.5 * s, -3 * s + stompL, 7 * s, 9 * s, 3 * s);
    ctx.roundRect(2.5 * s, -3 * s + stompR, 7 * s, 9 * s, 3 * s);
    ctx.fill();
    ctx.stroke();

    // Heavy mutated arms swinging at sides
    const armG = ctx.createLinearGradient(-16 * s, -14 * s, -10 * s, 2 * s);
    armG.addColorStop(0, flash ? '#FFFFFF' : iced ? '#60A5FA' : '#65A30D');
    armG.addColorStop(1, flash ? '#E2E8F0' : iced ? '#1E3A8A' : '#365314');
    ctx.fillStyle = armG;
    ctx.beginPath();
    ctx.ellipse(-14 * s, -7 * s + stompR * 0.5, 4.6 * s, 9 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(14 * s, -7 * s + stompL * 0.5, 4.6 * s, 9 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bloated pear-shaped 3D Torso with specular & underside occlusion
    const bodyGrad = ctx.createRadialGradient(-4 * s, -16 * s, 2 * s, 0, -10 * s, 16 * s);
    bodyGrad.addColorStop(0, flash ? '#FFFFFF' : iced ? '#93C5FD' : '#65A30D');
    bodyGrad.addColorStop(0.55, flash ? '#FFFFFF' : iced ? '#2563EB' : '#3F6212');
    bodyGrad.addColorStop(1, flash ? '#E2E8F0' : iced ? '#172554' : '#1A2E05');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-11 * s, -19 * s);
    ctx.bezierCurveTo(-17 * s, -11 * s, -15 * s, 1 * s, 0, 2 * s);
    ctx.bezierCurveTo(15 * s, 1 * s, 17 * s, -11 * s, 11 * s, -19 * s);
    ctx.quadraticCurveTo(0, -24 * s, -11 * s, -19 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pulsing bioluminescent toxic belly sac & raised acid pustules
    if (!flash) {
      const pulse = 1 + 0.08 * Math.sin(time * 7 + z.walkPhase);
      const bellyG = ctx.createRadialGradient(-2 * s, -9 * s, 1 * s, 0, -7.5 * s, 9.5 * s * pulse);
      bellyG.addColorStop(0, '#ECFCCB');
      bellyG.addColorStop(0.45, '#A3E635');
      bellyG.addColorStop(1, '#365314');
      ctx.fillStyle = bellyG;
      ctx.beginPath();
      ctx.ellipse(0, -7.5 * s, 8.8 * s * pulse, 6.8 * s * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      // 3 glowing pustule sacs on shoulders
      ctx.fillStyle = '#BEF264';
      [
        [-8.5, -16, 2.5],
        [7.5, -15, 2.8],
        [-5, -13, 1.8],
      ].forEach(([bx, by, br]) => {
        ctx.beginPath();
        ctx.arc(bx * s, by * s, br * s, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Hunched Mutant Head sunken into shoulders + glowing toxic maw
    const headG = ctx.createRadialGradient(-2 * s, -25 * s, 1 * s, 0, -23 * s, 8.5 * s);
    headG.addColorStop(0, flash ? '#FFFFFF' : iced ? '#BAE6FD' : '#A3E635');
    headG.addColorStop(0.65, flash ? '#FFFFFF' : iced ? '#3B82F6' : '#4D7C0F');
    headG.addColorStop(1, flash ? '#E2E8F0' : iced ? '#1E3A8A' : '#1A2E05');
    ctx.fillStyle = headG;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1 * s;
    ctx.beginPath();
    ctx.ellipse(0, -23 * s, 8 * s, 7.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-3 * s, -23.5 * s, 1.5 * s, 0, Math.PI * 2);
      ctx.arc(3 * s, -23.5 * s, 1.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D9F99D';
      ctx.beginPath();
      ctx.roundRect(-4 * s, -19.5 * s, 8 * s, 2.4 * s, 1 * s);
      ctx.fill();
    }
  } else if (z.type === 'RIOT_SHIELD') {
    // Broad-Shouldered Armored SWAT Brute with Beveled 3D Curved Steel Riot Shield!
    const stompL = stride * 2.4 * s;
    const stompR = -stride * 2.4 * s;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1 * s;

    // Armored Tactical Legs & Knee Pads
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-7.5 * s, -3 * s + stompL, 5.5 * s, 9 * s, 2 * s);
    ctx.roundRect(2 * s, -3 * s + stompR, 5.5 * s, 9 * s, 2 * s);
    ctx.fill();
    ctx.stroke();

    // Kevlar Armored Torso + Beveled Shoulder Pauldrons
    const armorGrad = ctx.createLinearGradient(-11 * s, -20 * s, 11 * s, -2 * s);
    armorGrad.addColorStop(0, flash ? '#FFFFFF' : iced ? '#60A5FA' : '#475569');
    armorGrad.addColorStop(0.5, flash ? '#FFFFFF' : iced ? '#2563EB' : '#334155');
    armorGrad.addColorStop(1, flash ? '#E2E8F0' : iced ? '#1E3A8A' : '#0F172A');
    ctx.fillStyle = armorGrad;
    ctx.beginPath();
    ctx.roundRect(-10.5 * s, -19 * s, 21 * s, 18 * s, 5 * s);
    ctx.fill();
    ctx.stroke();

    // Shoulder pads
    ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
    ctx.beginPath();
    ctx.ellipse(-11 * s, -15 * s, 4.2 * s, 5.2 * s, 0.2, 0, Math.PI * 2);
    ctx.ellipse(11 * s, -15 * s, 4.2 * s, 5.2 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sculpted Glossy SWAT Riot Helmet with Visor
    const helmG = ctx.createRadialGradient(-3 * s, -27 * s, 1 * s, 0, -24.5 * s, 9.5 * s);
    helmG.addColorStop(0, flash ? '#FFFFFF' : '#64748B');
    helmG.addColorStop(0.55, flash ? '#FFFFFF' : '#1E293B');
    helmG.addColorStop(1, '#090D14');
    ctx.fillStyle = helmG;
    ctx.beginPath();
    ctx.arc(0, -24.5 * s, 8.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Tactical Visor with glowing undead eye glint
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-6.2 * s, -26 * s, 12.4 * s, 4.6 * s, 2 * s);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-4.6 * s, -25.1 * s, 9.2 * s, 1.3 * s);
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(-3.2 * s, -23.3 * s, 2 * s, 1.3 * s);
      ctx.fillRect(1.2 * s, -23.3 * s, 2 * s, 1.3 * s);
    }

    // 3D Angled Heavy Steel Riot Shield (with metallic sheen, viewport & rivets!)
    if (z.shieldHp > 0) {
      const shGrad = ctx.createLinearGradient(-14 * s, -18 * s, 14 * s, 2 * s);
      if (flash) {
        shGrad.addColorStop(0, '#FFFFFF');
        shGrad.addColorStop(1, '#CBD5E1');
      } else {
        shGrad.addColorStop(0, '#94A3B8');
        shGrad.addColorStop(0.35, '#64748B');
        shGrad.addColorStop(0.52, '#CBD5E1');
        shGrad.addColorStop(0.75, '#475569');
        shGrad.addColorStop(1, '#1E293B');
      }
      ctx.fillStyle = shGrad;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.3 * s;
      ctx.beginPath();
      ctx.moveTo(-13.5 * s, -15.5 * s);
      ctx.quadraticCurveTo(0, -18 * s, 13.5 * s, -15.5 * s);
      ctx.lineTo(12 * s, 1 * s);
      ctx.quadraticCurveTo(0, 4 * s, -12 * s, 1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reinforced viewport slit & yellow SWAT hazard bar
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-7.5 * s, -13.2 * s, 15 * s, 3 * s);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(-6.2 * s, -12.4 * s, 12.4 * s, 1.3 * s);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-9.5 * s, -6.5 * s, 19 * s, 2.8 * s);
      // Corner rivets
      ctx.fillStyle = '#E2E8F0';
      [
        [-10, -13.5],
        [10, -13.5],
        [-9, -1],
        [9, -1],
      ].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx * s, ry * s, 1 * s, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (z.type === 'BOMBER') {
    // Hunched Hazmat Sapper Carrying Pressurized Red Bomb Barrel + Gas Mask
    const stompL = stride * 3 * s;
    const stompR = -stride * 3 * s;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2 * s;

    // Heavy Hazmat Boots
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.roundRect(-6.5 * s, -3 * s + stompL, 4.8 * s, 8.5 * s, 2 * s);
    ctx.roundRect(1.7 * s, -3 * s + stompR, 4.8 * s, 8.5 * s, 2 * s);
    ctx.fill();
    ctx.stroke();

    // Yellow Crinkled Hazmat Suit Body
    const suitG = ctx.createLinearGradient(-9 * s, -16 * s, 9 * s, 0);
    suitG.addColorStop(0, flash ? '#FFFFFF' : '#FACC15');
    suitG.addColorStop(0.55, flash ? '#FFFFFF' : '#CA8A04');
    suitG.addColorStop(1, flash ? '#E2E8F0' : '#713F12');
    ctx.fillStyle = suitG;
    ctx.beginPath();
    ctx.roundRect(-8.5 * s, -15 * s, 17 * s, 15 * s, 5 * s);
    ctx.fill();
    ctx.stroke();

    // 3D Cylindrical Pressurized Red Explosive Barrel on Back/Shoulders
    const blink = Math.sin(time * 18) > 0;
    const tankG = ctx.createLinearGradient(-11 * s, -27 * s, 11 * s, -16 * s);
    tankG.addColorStop(0, blink ? '#F87171' : '#DC2626');
    tankG.addColorStop(0.5, blink ? '#EF4444' : '#991B1B');
    tankG.addColorStop(1, '#450A0A');
    ctx.fillStyle = tankG;
    ctx.beginPath();
    ctx.roundRect(-11 * s, -27 * s, 22 * s, 10.5 * s, 4.5 * s);
    ctx.fill();
    ctx.stroke();
    // Steel straps & pulsing danger beacon
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6 * s, -27 * s, 2.5 * s, 10.5 * s);
    ctx.fillRect(3.5 * s, -27 * s, 2.5 * s, 10.5 * s);
    ctx.fillStyle = blink ? '#FEF08A' : '#FCA5A5';
    ctx.beginPath();
    ctx.arc(0, -22 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Hazmat Hood + Gas Mask Respirator
    ctx.fillStyle = flash ? '#FFFFFF' : '#EAB308';
    ctx.beginPath();
    ctx.arc(0, -18.5 * s, 6.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      // Gas mask faceplate & twin filter canisters
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(0, -17.5 * s, 4.5 * s, 3.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(-4.6 * s, -16.5 * s, 2 * s, 0, Math.PI * 2);
      ctx.arc(4.6 * s, -16.5 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-2 * s, -18.4 * s, 1.3 * s, 0, Math.PI * 2);
      ctx.arc(2 * s, -18.4 * s, 1.3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (z.type === 'SIEGE_BOSS') {
    // Towering Siege Juggernaut Boss (Hydraulic Legs, Riveted Iron Furnace Chest, Spiked Pauldrons & Siege Arms!)
    const stompL = stride * 3.8 * s;
    const stompR = -stride * 3.8 * s;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8 * s;

    // Massive Armored Hydraulic Legs
    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.beginPath();
    ctx.roundRect(-18 * s, -8 * s + stompL, 13 * s, 15 * s, 4 * s);
    ctx.roundRect(5 * s, -8 * s + stompR, 13 * s, 15 * s, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Huge Swinging Mutant Claw Arm (Left) & Iron Siege Ram Arm (Right)
    ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
    ctx.beginPath();
    ctx.ellipse(-28 * s, -14 * s + stompR * 0.7, 7.5 * s, 15 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.beginPath();
    ctx.roundRect(21 * s, -24 * s + stompL * 0.7, 13 * s, 24 * s, 5 * s);
    ctx.fill();
    ctx.stroke();

    // Massive Tapered Crimson-Iron Boss Torso
    const bossGrad = ctx.createRadialGradient(-6 * s, -32 * s, 4 * s, 0, -22 * s, 32 * s);
    bossGrad.addColorStop(0, flash ? '#FFFFFF' : iced ? '#60A5FA' : '#B91C1C');
    bossGrad.addColorStop(0.55, flash ? '#FFFFFF' : iced ? '#2563EB' : '#7F1D1D');
    bossGrad.addColorStop(1, flash ? '#CBD5E1' : iced ? '#1E3A8A' : '#2C0A0A');
    ctx.fillStyle = bossGrad;
    ctx.beginPath();
    ctx.moveTo(-25 * s, -39 * s);
    ctx.quadraticCurveTo(0, -45 * s, 25 * s, -39 * s);
    ctx.lineTo(19 * s, -3 * s);
    ctx.lineTo(-19 * s, -3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Riveted Iron Chest Armor Plate
    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.beginPath();
    ctx.moveTo(-17 * s, -34 * s);
    ctx.lineTo(17 * s, -34 * s);
    ctx.lineTo(13 * s, -12 * s);
    ctx.lineTo(-13 * s, -12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Spiked Metal Shoulder Pauldrons
    const pGrad = ctx.createRadialGradient(-24 * s, -36 * s, 2 * s, -23 * s, -32 * s, 13 * s);
    pGrad.addColorStop(0, '#94A3B8');
    pGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = flash ? '#FFFFFF' : pGrad;
    ctx.beginPath();
    ctx.arc(-24 * s, -32 * s, 11.5 * s, 0, Math.PI * 2);
    ctx.arc(24 * s, -32 * s, 11.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Shoulder spikes
    ctx.fillStyle = '#CBD5E1';
    [
      [-31, -39, -37, -48, -24, -42],
      [31, -39, 37, -48, 24, -42],
    ].forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.beginPath();
      ctx.moveTo(x1 * s, y1 * s);
      ctx.lineTo(x2 * s, y2 * s);
      ctx.lineTo(x3 * s, y3 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Pulsing Molten Furnace Reactor Core
    const glow = 1 + 0.12 * Math.sin(time * 9);
    const coreG = ctx.createRadialGradient(0, -23 * s, 1 * s, 0, -23 * s, 10 * s * glow);
    coreG.addColorStop(0, '#FEF08A');
    coreG.addColorStop(0.5, '#F97316');
    coreG.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(0, -23 * s, 10 * s * glow, 0, Math.PI * 2);
    ctx.fill();

    // Horned Armored Boss Helmet + Blazing Tri-Optic Visor
    ctx.fillStyle = flash ? '#FFFFFF' : '#450A0A';
    ctx.beginPath();
    ctx.ellipse(0, -47 * s, 12.5 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Iron brow plate & visor
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-11 * s, -54 * s, 22 * s, 9 * s, 4 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-8 * s, -49 * s, 16 * s, 3.6 * s);
  }

  // Status overlays: Frozen ice crystal, Burn flame, Shock sparks
  if (z.freezeTimer > 0) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(-12 * s, 2 * s);
    ctx.lineTo(-8 * s, -26 * s);
    ctx.lineTo(2 * s, -31 * s);
    ctx.lineTo(12 * s, -19 * s);
    ctx.lineTo(10 * s, 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (z.burnTimer > 0) {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.78)';
    ctx.beginPath();
    ctx.arc((Math.random() - 0.5) * 6 * s, -26 * s, (4 + Math.random() * 2.5) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (z.shockTimer > 0) {
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(-11 * s, -18 * s);
    ctx.lineTo(0, -24 * s);
    ctx.lineTo(11 * s, -14 * s);
    ctx.stroke();
  }

  ctx.restore();

  // Clean mini HP / Shield bar on damaged units
  if (z.hp < z.maxHp || z.shieldHp > 0 || z.type === 'SIEGE_BOSS') {
    const bw = (z.type === 'SIEGE_BOSS' ? 58 : z.type === 'RIOT_SHIELD' ? 30 : 22) * s;
    const bh = (z.type === 'SIEGE_BOSS' ? 5.5 : 3.5) * s;
    const by = (z.type === 'SIEGE_BOSS' ? -66 : -36) * s;
    ctx.fillStyle = 'rgba(10, 12, 16, 0.88)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = z.type === 'SIEGE_BOSS' ? '#EF4444' : '#22C55E';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, z.hp / z.maxHp), bh);
    if (z.maxShieldHp > 0 && z.shieldHp > 0) {
      ctx.fillStyle = '#60A5FA';
      ctx.fillRect(-bw / 2, by - 4.2 * s, bw * Math.max(0, z.shieldHp / z.maxShieldHp), 2.8 * s);
    }
  }

  ctx.restore();
}

function drawArmoredJeep(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  jeep: ArmoredJeepEntity,
  time: number,
  unit: number
) {
  const { scale } = roadBoundsAtY(jeep.y);
  const s = unit * scale * (jeep.heavy ? 1.24 : 1.0);
  const px = jeep.x * w;
  const py = jeep.y * h;

  ctx.save();
  ctx.translate(px, py);

  // Headlight beams cutting forward into the road!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamG = ctx.createLinearGradient(0, -18 * s, 0, -110 * s);
  beamG.addColorStop(0, jeep.inferno ? 'rgba(251, 146, 60, 0.55)' : 'rgba(254, 240, 138, 0.48)');
  beamG.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = beamG;
  ctx.beginPath();
  ctx.moveTo(-12 * s, -22 * s);
  ctx.lineTo(-34 * s, -110 * s);
  ctx.lineTo(34 * s, -110 * s);
  ctx.lineTo(12 * s, -22 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Inferno aura if Synergy INFERNO_JEEP is active!
  if (jeep.inferno) {
    ctx.fillStyle = `rgba(249, 115, 22, ${0.35 + 0.15 * Math.sin(time * 20)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32 * s, 42 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.roundRect(-21 * s, -24 * s, 42 * s, 52 * s, 9 * s);
  ctx.fill();

  // Tires
  ctx.fillStyle = '#0F172A';
  [
    [-22, -20],
    [16, -20],
    [-22, 8],
    [16, 8],
  ].forEach(([tx, ty]) => {
    ctx.fillRect(tx * s, ty * s, 6 * s, 14 * s);
  });

  // Armored Chassis
  ctx.fillStyle = jeep.inferno ? '#9A3412' : jeep.heavy ? '#3F4E3A' : '#4D6B3C';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.roundRect(-18 * s, -26 * s, 36 * s, 50 * s, 6 * s);
  ctx.fill();
  ctx.stroke();

  // Reinforced Ramming Bulldozer Plow in front!
  ctx.fillStyle = jeep.inferno ? '#F97316' : '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-22 * s, -24 * s);
  ctx.lineTo(0, -34 * s);
  ctx.lineTo(22 * s, -24 * s);
  ctx.lineTo(18 * s, -19 * s);
  ctx.lineTo(-18 * s, -19 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Windshield & Roof Hatch
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(-13 * s, -13 * s, 26 * s, 9 * s);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(0, 8 * s, 8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawModularFortressWall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Gen2RenderState,
  unit: number
) {
  const wy = h * WALL_Y;

  ctx.save();

  // 1. HIGH-VOLTAGE SHOCK FENCE MODULE (In front of the wall!)
  if (s.wallLevels.SHOCK_FENCE > 0) {
    const fy = wy - 14 * unit;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = (2.2 + s.wallLevels.SHOCK_FENCE * 0.7) * unit;
    ctx.shadowColor = '#60A5FA';
    ctx.shadowBlur = 10 * unit;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const fx = w * (0.14 + (i / 14) * 0.72);
      const jitter = Math.sin(s.time * 28 + i * 2.1) * 4 * unit;
      if (i === 0) ctx.moveTo(fx, fy + jitter);
      else ctx.lineTo(fx, fy + jitter);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // 2. SCULPTED 3D FORTRESS WALL BODY
  const wallGrad = ctx.createLinearGradient(0, wy - 10 * unit, 0, wy + 26 * unit);
  wallGrad.addColorStop(0, s.wallHitFlash > 0 ? '#EF4444' : '#64748B');
  wallGrad.addColorStop(0.45, s.wallHitFlash > 0 ? '#991B1B' : '#334155');
  wallGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = wallGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.6 * unit;
  ctx.fillRect(w * 0.06, wy - 8 * unit, w * 0.88, 28 * unit);
  ctx.strokeRect(w * 0.06, wy - 8 * unit, w * 0.88, 28 * unit);

  // Center Armored Gate with yellow hazard chevrons
  ctx.fillStyle = '#475569';
  ctx.fillRect(w * 0.38, wy - 11 * unit, w * 0.24, 31 * unit);
  ctx.strokeRect(w * 0.38, wy - 11 * unit, w * 0.24, 31 * unit);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(w * 0.4, wy - 5 * unit, w * 0.2, 4 * unit);

  // 3. WALL FLAME NOZZLES MODULE
  if (s.wallLevels.WALL_FLAME > 0) {
    [0.34, 0.66].forEach((nx) => {
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.roundRect(w * nx - 7 * unit, wy - 15 * unit, 14 * unit, 12 * unit, 3 * unit);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(w * nx, wy - 14 * unit, 3.5 * unit, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 4. LEFT & RIGHT AUTO-SENTRY TURRET MODULES
  if (s.wallLevels.SENTRY_TURRET > 0) {
    const drawSentry = (sx: number, angle: number) => {
      ctx.save();
      ctx.translate(sx, wy - 2 * unit);
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.2 * unit;
      ctx.beginPath();
      ctx.arc(0, 0, 14 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(angle);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(-8 * unit, -8 * unit, 16 * unit, 16 * unit, 4 * unit);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(6 * unit, -5 * unit, 15 * unit, 3.5 * unit);
      ctx.fillRect(6 * unit, 1.5 * unit, 15 * unit, 3.5 * unit);
      if (s.sentryFlash > 0) {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(23 * unit, 0, 6 * unit, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawSentry(w * 0.22, s.sentryLeftAngle);
    drawSentry(w * 0.78, s.sentryRightAngle);
  }

  // 5. PROMINENT ELEVATED HERO DEFENDER (铁壁先锋 · 莉娅) ON COMMAND BATTLEMENT!
  const hx = w * 0.5;
  const hy = wy - 10 * unit; // Elevated clearly above the wall & unobstructed by bottom HUD!
  const recoil = s.heroMuzzleFlash * 3.8 * unit;
  const breath = Math.sin(s.time * 3.5) * 1.4 * unit;

  ctx.save();
  ctx.translate(hx, hy);

  // Elevated Circular Armored Command Deck + Golden Tactical Halo Ring
  const deckGrad = ctx.createRadialGradient(0, 6 * unit, 4 * unit, 0, 8 * unit, 34 * unit);
  deckGrad.addColorStop(0, '#475569');
  deckGrad.addColorStop(0.75, '#1E293B');
  deckGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = deckGrad;
  ctx.strokeStyle = '#0B0F17';
  ctx.lineWidth = 2.6 * unit;
  ctx.beginPath();
  ctx.ellipse(0, 10 * unit, 33 * unit, 13 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing golden commander spotlight ring on the battlement deck
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + 0.25 * Math.sin(s.time * 4)})`;
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  ctx.ellipse(0, 9.5 * unit, 27 * unit, 9.5 * unit, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Hero Ground Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.beginPath();
  ctx.ellipse(0, 10 * unit, 19 * unit, 7.5 * unit, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle Laser Target Sight Line extending straight out of the Rifle Barrel!
  ctx.save();
  ctx.translate(9 * unit, -11 * unit);
  ctx.rotate(s.heroAimAngle);
  const sightGrad = ctx.createLinearGradient(34 * unit, 0, 155 * unit, 0);
  sightGrad.addColorStop(0, 'rgba(251, 191, 36, 0.52)');
  sightGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.strokeStyle = sightGrad;
  ctx.lineWidth = 1.4 * unit;
  ctx.beginPath();
  ctx.moveTo(34 * unit, 0);
  ctx.lineTo(155 * unit, 0);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(0, breath);

  // Flowing Crimson-Amber Tactical Scarf fluttering in the battlefield wind!
  const flutter = Math.sin(s.time * 7.5) * 4.5 * unit;
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#450A0A';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.moveTo(-7 * unit, -14 * unit);
  ctx.quadraticCurveTo(-18 * unit, -4 * unit + flutter, -22 * unit, 6 * unit + flutter * 0.7);
  ctx.lineTo(-12 * unit, 8 * unit + flutter * 0.4);
  ctx.quadraticCurveTo(-8 * unit, -2 * unit, -2 * unit, -12 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wide Combat Stance Armored Boots & Leg Greaves
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.4 * unit;
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-13 * unit, -3 * unit, 9 * unit, 14 * unit, 3.5 * unit);
  ctx.roundRect(4 * unit, -3 * unit, 9 * unit, 14 * unit, 3.5 * unit);
  ctx.fill();
  ctx.stroke();
  // Gold knee guards
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-11.5 * unit, 1 * unit, 6 * unit, 3.5 * unit);
  ctx.fillRect(5.5 * unit, 1 * unit, 6 * unit, 3.5 * unit);

  // Sculpted 3D Olive-Gold Armored Exo-Vest Torso
  const vestGrad = ctx.createLinearGradient(-15 * unit, -22 * unit, 15 * unit, 0);
  vestGrad.addColorStop(0, '#65A30D');
  vestGrad.addColorStop(0.45, '#4D5D3B');
  vestGrad.addColorStop(1, '#1F2918');
  ctx.fillStyle = vestGrad;
  ctx.beginPath();
  ctx.moveTo(-15 * unit, -20 * unit);
  ctx.quadraticCurveTo(0, -25 * unit, 15 * unit, -20 * unit);
  ctx.lineTo(12 * unit, 0);
  ctx.lineTo(-12 * unit, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Beveled Armored Shoulder Pauldrons with Amber Accent Stripes
  const pauldronGrad = ctx.createRadialGradient(-16 * unit, -18 * unit, 1 * unit, -15 * unit, -15 * unit, 9 * unit);
  pauldronGrad.addColorStop(0, '#94A3B8');
  pauldronGrad.addColorStop(1, '#334155');
  ctx.fillStyle = pauldronGrad;
  ctx.beginPath();
  ctx.ellipse(-15.5 * unit, -15 * unit, 6.2 * unit, 7.5 * unit, 0.25, 0, Math.PI * 2);
  ctx.ellipse(15.5 * unit, -15 * unit, 6.2 * unit, 7.5 * unit, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Glowing tactical energy spine on back armor
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(-2.6 * unit, -16 * unit, 5.2 * unit, 11 * unit);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(-1.2 * unit, -14.5 * unit, 2.4 * unit, 8 * unit);

  // Heavy Stylized Tactical Pulse Rifle (Tracks target with live recoil!)
  ctx.save();
  ctx.translate(9 * unit, -11 * unit);
  ctx.rotate(s.heroAimAngle);
  ctx.translate(-recoil, 0);

  // Rifle receiver & heat shroud
  const gunG = ctx.createLinearGradient(0, -5 * unit, 0, 5 * unit);
  gunG.addColorStop(0, '#64748B');
  gunG.addColorStop(0.5, '#1E293B');
  gunG.addColorStop(1, '#0F172A');
  ctx.fillStyle = gunG;
  ctx.strokeStyle = '#090D14';
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  ctx.roundRect(-8 * unit, -4.8 * unit, 36 * unit, 9.6 * unit, 3 * unit);
  ctx.fill();
  ctx.stroke();
  // Heavy extended twin barrel & amber tactical rail
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(26 * unit, -3.5 * unit, 10 * unit, 2.8 * unit);
  ctx.fillRect(26 * unit, 0.8 * unit, 10 * unit, 2.8 * unit);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(2 * unit, -2 * unit, 16 * unit, 4 * unit);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(19 * unit, -1.6 * unit, 6 * unit, 3.2 * unit);

  // Dramatic Starburst Muzzle Flash!
  if (s.heroMuzzleFlash > 0) {
    const mf = (10 + Math.random() * 6) * unit;
    const flashG = ctx.createRadialGradient(39 * unit, 0, 2 * unit, 39 * unit, 0, mf * 1.4);
    flashG.addColorStop(0, '#FFFFFF');
    flashG.addColorStop(0.45, '#FEF08A');
    flashG.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = flashG;
    ctx.beginPath();
    ctx.arc(39 * unit, 0, mf * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sculpted Hero Head: Layered Golden-Blonde Spiky Hair + Pony Tail + Glowing Visor & Headset!
  const hairGrad = ctx.createRadialGradient(-3 * unit, -33 * unit, 2 * unit, 0, -29 * unit, 14 * unit);
  hairGrad.addColorStop(0, '#FEF08A');
  hairGrad.addColorStop(0.55, '#FACC15');
  hairGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = '#1E1404';
  ctx.lineWidth = 2.3 * unit;
  ctx.beginPath();
  ctx.arc(0, -28.5 * unit, 12.2 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dynamic golden hair spikes & flowing ponytail crown
  ctx.beginPath();
  ctx.moveTo(-11 * unit, -30 * unit);
  ctx.lineTo(-15 * unit, -38 * unit);
  ctx.lineTo(-6 * unit, -36 * unit);
  ctx.lineTo(0, -43 * unit);
  ctx.lineTo(6 * unit, -36 * unit);
  ctx.lineTo(15 * unit, -38 * unit);
  ctx.lineTo(11 * unit, -30 * unit);
  ctx.quadraticCurveTo(0, -34 * unit, -11 * unit, -30 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tactical Comms Headset & Glowing Cyan-Amber Visor Band
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.roundRect(-14 * unit, -31.5 * unit, 4 * unit, 7 * unit, 2 * unit);
  ctx.roundRect(10 * unit, -31.5 * unit, 4 * unit, 7 * unit, 2 * unit);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.roundRect(-8.5 * unit, -34.5 * unit, 17 * unit, 4.2 * unit, 2 * unit);
  ctx.fill();
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(-5.5 * unit, -33.6 * unit, 11 * unit, 1.4 * unit);

  ctx.restore();
  ctx.restore();

  // 6. HOVERING ARMORED TACTICAL / REPAIR DRONE (Also serves as the High-Energy Laser Emitter!)
  const { x: dx, y: dy } = getDronePixelPos(w, h, s.time, unit);
  const isRepair = s.wallLevels.REPAIR_DRONE > 0;
  const firingLaser = s.lasers.length > 0;
  ctx.save();
  ctx.translate(dx, dy);

  // Active Laser Charging Halo Ring when firing High-Energy Laser
  if (firingLaser) {
    ctx.save();
    ctx.rotate(s.time * 6);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
    ctx.lineWidth = 2 * unit;
    ctx.setLineDash([6 * unit, 4 * unit]);
    ctx.beginPath();
    ctx.arc(0, 0, 17 * unit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Twin spinning translucent rotor discs
  ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
  ctx.strokeStyle = firingLaser ? '#22D3EE' : isRepair ? '#4ADE80' : '#38BDF8';
  ctx.lineWidth = 1.4 * unit;
  [-11, 11].forEach((rx) => {
    ctx.beginPath();
    ctx.ellipse(rx * unit, -7 * unit, 7 * unit, 2.5 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Drone Armored Hull
  const droneG = ctx.createRadialGradient(-3 * unit, -3 * unit, 1 * unit, 0, 0, 12 * unit);
  droneG.addColorStop(0, firingLaser ? '#A5F3FC' : isRepair ? '#4ADE80' : '#7DD3FC');
  droneG.addColorStop(0.6, firingLaser ? '#0891B2' : isRepair ? '#15803D' : '#0369A1');
  droneG.addColorStop(1, '#0F172A');
  ctx.fillStyle = droneG;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11.5 * unit, 8.5 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing Optical Sensor / Laser Emitter Core
  ctx.fillStyle = firingLaser ? '#ECFEFF' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -1 * unit, (firingLaser ? 4.8 : 3.8) * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function getDronePixelPos(w: number, h: number, time: number, unit: number) {
  const wy = h * WALL_Y;
  return {
    x: w * 0.68 + Math.sin(time * 2.6) * 9 * unit,
    y: wy - 30 * unit + Math.cos(time * 3.4) * 5 * unit,
  };
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: BattleProjectile,
  unit: number
) {
  const px = p.x * w;
  const py = p.y * h;
  // TRUE screen-space flight angle so every bullet & wake aligns 100% with its trajectory!
  const ang = Math.atan2(p.vy * h, p.vx * w);

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);

  if (p.isThermo) {
    // Blazing Thermobaric Incendiary Rocket / Fireball with fiery comet wake
    const tailGrad = ctx.createLinearGradient(-28 * unit, 0, 4 * unit, 0);
    tailGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    tailGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.75)');
    tailGrad.addColorStop(1, 'rgba(254, 240, 138, 0.95)');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(4 * unit, -5.5 * unit);
    ctx.lineTo(-28 * unit, 0);
    ctx.lineTo(4 * unit, 5.5 * unit);
    ctx.closePath();
    ctx.fill();

    // Outer fiery heat aura
    const halo = ctx.createRadialGradient(2 * unit, 0, 2 * unit, 2 * unit, 0, 14 * unit);
    halo.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    halo.addColorStop(0.42, 'rgba(249, 115, 22, 0.85)');
    halo.addColorStop(0.75, 'rgba(220, 38, 38, 0.35)');
    halo.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(2 * unit, 0, 14 * unit, 0, Math.PI * 2);
    ctx.fill();

    // Molten warhead core
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 1.6 * unit;
    ctx.beginPath();
    ctx.ellipse(3 * unit, 0, 6.2 * unit, 4.6 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (p.isCryo) {
    // Translucent frost-mist trail + 3D multi-faceted crystalline icicle spear
    const frostTail = ctx.createLinearGradient(-24 * unit, 0, 4 * unit, 0);
    frostTail.addColorStop(0, 'rgba(56, 189, 248, 0)');
    frostTail.addColorStop(0.6, 'rgba(125, 211, 252, 0.5)');
    frostTail.addColorStop(1, 'rgba(224, 242, 254, 0.88)');
    ctx.fillStyle = frostTail;
    ctx.beginPath();
    ctx.moveTo(2 * unit, -4 * unit);
    ctx.lineTo(-24 * unit, 0);
    ctx.lineTo(2 * unit, 4 * unit);
    ctx.closePath();
    ctx.fill();

    // Soft icy aura
    const iceGlow = ctx.createRadialGradient(2 * unit, 0, 1 * unit, 2 * unit, 0, 11 * unit);
    iceGlow.addColorStop(0, 'rgba(224, 242, 254, 0.7)');
    iceGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = iceGlow;
    ctx.beginPath();
    ctx.arc(2 * unit, 0, 11 * unit, 0, Math.PI * 2);
    ctx.fill();

    // Upper light facet
    ctx.fillStyle = '#F0F9FF';
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 1.4 * unit;
    ctx.beginPath();
    ctx.moveTo(12 * unit, 0);
    ctx.lineTo(-2 * unit, -5.2 * unit);
    ctx.lineTo(-9 * unit, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower shadow facet for 3D crystal volume
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(12 * unit, 0);
    ctx.lineTo(-2 * unit, 5.2 * unit);
    ctx.lineTo(-9 * unit, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // High-velocity Tapered Tracer Streak + Armor-Piercing Warhead (Rifle / Flame / Sentry)
    const isFlame = Boolean(p.isFlame);
    const isSentry = p.source === 'SENTRY';
    const tailLen = (isSentry ? 20 : 28) * unit;

    // Tapered glowing tracer streak
    const tailG = ctx.createLinearGradient(-tailLen, 0, 6 * unit, 0);
    tailG.addColorStop(0, isFlame ? 'rgba(239, 68, 68, 0)' : 'rgba(245, 158, 11, 0)');
    tailG.addColorStop(0.55, isFlame ? 'rgba(249, 115, 22, 0.65)' : 'rgba(251, 191, 36, 0.62)');
    tailG.addColorStop(1, isFlame ? 'rgba(254, 240, 138, 0.95)' : 'rgba(255, 251, 235, 0.98)');
    ctx.fillStyle = tailG;
    ctx.beginPath();
    ctx.moveTo(5 * unit, -(isSentry ? 2.2 : 2.8) * unit);
    ctx.lineTo(-tailLen, 0);
    ctx.lineTo(5 * unit, (isSentry ? 2.2 : 2.8) * unit);
    ctx.closePath();
    ctx.fill();

    // Subtle bloom halo around projectile nose
    const noseGlow = ctx.createRadialGradient(5 * unit, 0, 0.5 * unit, 5 * unit, 0, 8 * unit);
    noseGlow.addColorStop(0, isFlame ? 'rgba(254, 215, 170, 0.85)' : 'rgba(254, 249, 195, 0.85)');
    noseGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = noseGlow;
    ctx.beginPath();
    ctx.arc(5 * unit, 0, 8 * unit, 0, Math.PI * 2);
    ctx.fill();

    // Pointed armored bullet head with crisp dark rim so it pops cleanly over asphalt!
    ctx.fillStyle = isFlame ? '#FFEDD5' : '#FFFFFF';
    ctx.strokeStyle = isFlame ? '#C2410C' : '#B45309';
    ctx.lineWidth = 1.2 * unit;
    ctx.beginPath();
    ctx.moveTo(10 * unit, 0);
    ctx.lineTo(3 * unit, -2.6 * unit);
    ctx.lineTo(-3 * unit, -1.6 * unit);
    ctx.lineTo(-3 * unit, 1.6 * unit);
    ctx.lineTo(3 * unit, 2.6 * unit);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawLaserBeam(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  laser: LaserBeamEntity,
  time: number,
  unit: number
) {
  // Always lock beam origin 100% pixel-accurately to the Hovering Tactical Drone optical lens!
  const drone = getDronePixelPos(w, h, time, unit);
  const sx = drone.x;
  const sy = drone.y - 1 * unit;
  const ex = laser.targetX * w;
  const ey = laser.targetY * h;
  const fadeOut = Math.min(1, laser.life / 0.22);
  const pulse = 1 + 0.16 * Math.sin(time * 48);

  const dx = ex - sx;
  const dy = ey - sy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.globalCompositeOperation = 'lighter';

  // 1. Wide atmospheric cyan plasma bloom
  ctx.strokeStyle = 'rgba(6, 182, 212, 0.24)';
  ctx.lineWidth = 18 * pulse * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 2. Focused electric sky-cyan energy jacket
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.68)';
  ctx.lineWidth = 8.5 * pulse * unit;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 3. Sizzling plasma energy helix weaving along the beam!
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
  ctx.lineWidth = 1.8 * unit;
  ctx.beginPath();
  const segments = 18;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const wave = Math.sin(t * 22 - time * 36) * 5.2 * unit * Math.sin(t * Math.PI);
    const bx = sx + dx * t + nx * wave;
    const by = sy + dy * t + ny * wave;
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.stroke();

  // 4. Razor-sharp hot white beam core
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.8 * unit;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 5. Emitter lens flare right on the Drone core
  const muzzleG = ctx.createRadialGradient(sx, sy, 1 * unit, sx, sy, 13 * pulse * unit);
  muzzleG.addColorStop(0, '#FFFFFF');
  muzzleG.addColorStop(0.4, 'rgba(34, 211, 238, 0.85)');
  muzzleG.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = muzzleG;
  ctx.beginPath();
  ctx.arc(sx, sy, 13 * pulse * unit, 0, Math.PI * 2);
  ctx.fill();

  // 6. Dynamic Plasma Impact Starburst & Scorch Ring at target (no flat white dot!)
  const impactG = ctx.createRadialGradient(ex, ey, 1.5 * unit, ex, ey, 20 * pulse * unit);
  impactG.addColorStop(0, '#FFFFFF');
  impactG.addColorStop(0.28, 'rgba(165, 243, 252, 0.92)');
  impactG.addColorStop(0.62, 'rgba(6, 182, 212, 0.45)');
  impactG.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = impactG;
  ctx.beginPath();
  ctx.arc(ex, ey, 20 * pulse * unit, 0, Math.PI * 2);
  ctx.fill();

  // Radiating plasma impact sparks
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 1.6 * unit;
  for (let i = 0; i < 6; i++) {
    const sa = time * 9 + (i * Math.PI) / 3;
    const r1 = 4 * unit;
    const r2 = (11 + (i % 2) * 5) * pulse * unit;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(sa) * r1, ey + Math.sin(sa) * r1);
    ctx.lineTo(ex + Math.cos(sa) * r2, ey + Math.sin(sa) * r2);
    ctx.stroke();
  }

  // Elliptical ground burn ring beneath impact
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.65)';
  ctx.lineWidth = 1.5 * unit;
  ctx.beginPath();
  ctx.ellipse(ex, ey + 3 * unit, 12 * pulse * unit, 6 * pulse * unit, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawVfx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: BattleVfx,
  unit: number
) {
  const t = Math.min(1, fx.age / fx.duration);
  const inv = 1 - t;
  const px = fx.x * w;
  const py = fx.y * h;

  ctx.save();

  if (fx.kind === 'EXPLOSION' || fx.kind === 'ORBITAL_STRIKE') {
    const r = fx.radius * w * (0.3 + 0.85 * Math.pow(t, 0.45));
    ctx.strokeStyle = `rgba(254, 240, 138, ${inv * 0.9})`;
    ctx.lineWidth = (fx.kind === 'ORBITAL_STRIKE' ? 6 : 3.5) * inv * unit;
    ctx.beginPath();
    ctx.arc(px, py, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();

    const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
    g.addColorStop(0, `rgba(255, 251, 235, ${inv})`);
    g.addColorStop(0.45, `rgba(249, 115, 22, ${inv * 0.88})`);
    g.addColorStop(0.85, `rgba(220, 38, 38, ${inv * 0.45})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.kind === 'ICE_NOVA') {
    const r = fx.radius * w * (0.25 + 0.9 * t);
    ctx.fillStyle = `rgba(56, 189, 248, ${inv * 0.28})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(224, 242, 254, ${inv})`;
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'LIGHTNING_BOLT') {
    // Sky-to-ground electromagnetic strike!
    ctx.strokeStyle = `rgba(165, 180, 252, ${inv})`;
    ctx.lineWidth = 5 * unit;
    ctx.beginPath();
    ctx.moveTo(px + (Math.random() - 0.5) * 14 * unit, 0);
    for (let i = 1; i <= 6; i++) {
      const ly = (py * i) / 6;
      const lx = px + (i === 6 ? 0 : (Math.random() - 0.5) * 24 * unit);
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(238, 242, 255, ${inv})`;
    ctx.beginPath();
    ctx.arc(px, py, 16 * inv * unit, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.kind === 'CHAIN_ARC' && fx.x2 !== undefined && fx.y2 !== undefined) {
    const p2x = fx.x2 * w;
    const p2y = fx.y2 * h;
    const midX = (px + p2x) / 2 + (Math.random() - 0.5) * 18 * unit;
    const midY = (py + p2y) / 2 + (Math.random() - 0.5) * 18 * unit;
    ctx.strokeStyle = `rgba(196, 181, 253, ${inv})`;
    ctx.lineWidth = 3.5 * unit;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(midX, midY);
    ctx.lineTo(p2x, p2y);
    ctx.stroke();
  } else if (fx.kind === 'FIRE_PATCH') {
    const r = fx.radius * w;
    const g = ctx.createRadialGradient(px, py, 2 * unit, px, py, r);
    g.addColorStop(0, `rgba(251, 146, 60, ${inv * 0.55})`);
    g.addColorStop(0.7, `rgba(220, 38, 38, ${inv * 0.25})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.kind === 'ACID_POOL') {
    const r = fx.radius * w;
    const g = ctx.createRadialGradient(px, py, 2 * unit, px, py, r);
    g.addColorStop(0, `rgba(163, 230, 53, ${inv * 0.65})`);
    g.addColorStop(0.65, `rgba(22, 163, 74, ${inv * 0.42})`);
    g.addColorStop(1, 'rgba(20, 83, 45, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(190, 242, 100, ${inv * 0.7})`;
    ctx.lineWidth = 1.6 * unit;
    ctx.beginPath();
    ctx.ellipse(px, py, r * (0.45 + 0.3 * ((fx.age * 2.5) % 1)), r * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'WALL_FLAME_JET') {
    const flameH = 95 * (0.4 + 0.6 * t) * unit;
    const g = ctx.createLinearGradient(px, py, px, py - flameH);
    g.addColorStop(0, `rgba(254, 240, 138, ${inv})`);
    g.addColorStop(0.5, `rgba(249, 115, 22, ${inv * 0.85})`);
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(px - 8 * unit, py);
    ctx.lineTo(px - 42 * unit, py - flameH);
    ctx.lineTo(px + 42 * unit, py - flameH);
    ctx.lineTo(px + 8 * unit, py);
    ctx.closePath();
    ctx.fill();
  } else if (fx.kind === 'REPAIR_BEAM' && fx.x2 !== undefined && fx.y2 !== undefined) {
    ctx.strokeStyle = `rgba(74, 222, 128, ${inv})`;
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(fx.x2 * w, fx.y2 * h);
    ctx.stroke();
  } else if (fx.kind === 'SPARK' || fx.kind === 'SHOCK_ZAP') {
    // Crisp radial impact flash + 5 directional flying sparks
    ctx.globalAlpha = inv;
    const r = fx.radius * unit;
    const sg = ctx.createRadialGradient(px, py, 0.5 * unit, px, py, r * 1.15);
    sg.addColorStop(0, '#FFFFFF');
    sg.addColorStop(0.45, fx.color);
    sg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(px, py, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 1.6 * inv * unit;
    ctx.lineCap = 'round';
    const seed = fx.x * 100 + fx.y * 50;
    for (let i = 0; i < 5; i++) {
      const a = seed + i * 1.26;
      const d1 = r * (0.3 + t * 0.7);
      const d2 = r * (0.9 + t * 1.2);
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * d1, py + Math.sin(a) * d1);
      ctx.lineTo(px + Math.cos(a) * d2, py + Math.sin(a) * d2);
      ctx.stroke();
    }
  }

  ctx.restore();
}
