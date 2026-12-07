import { TOWER_BLUEPRINTS, ZOMBIE_BLUEPRINTS } from './data';
import {
  FloatingText,
  ProjectileInstance,
  StageConfig,
  TowerInstance,
  TowerType,
  VisualEffect,
  ZombieInstance,
} from './types';

export interface ViewportTransform {
  offsetX: number;
  offsetY: number;
  drawW: number;
  drawH: number;
}

/**
 * Computes a cover-fill transform for the 16:9 tactical battle world inside
 * 16:9, 19.5:9, or 20:9 landscape screens so zero ugly black bars appear
 * while keeping all gameplay pads & lanes safely inside the visible viewport.
 */
export function computeViewportTransform(canvasW: number, canvasH: number): ViewportTransform {
  const targetRatio = 16 / 9;
  const currentRatio = canvasW / Math.max(1, canvasH);

  // Use mild smart fit: ensure full battlefield width/height stay playable
  if (currentRatio > targetRatio) {
    // Ultra-wide (19.5:9 / 20:9): scale height slightly so map covers nicely without clipping road
    const drawH = canvasH;
    const drawW = drawH * targetRatio;
    // Allow subtle horizontal stretch/fill only for background while keeping coordinates crisp
    return {
      offsetX: (canvasW - drawW) / 2,
      offsetY: 0,
      drawW,
      drawH,
    };
  } else {
    const drawW = canvasW;
    const drawH = drawW / targetRatio;
    return {
      offsetX: 0,
      offsetY: (canvasH - drawH) / 2,
      drawW,
      drawH,
    };
  }
}

export function worldToCanvas(wx: number, wy: number, vp: ViewportTransform) {
  return {
    x: vp.offsetX + wx * vp.drawW,
    y: vp.offsetY + wy * vp.drawH,
  };
}

export function canvasToWorld(cx: number, cy: number, vp: ViewportTransform) {
  return {
    x: (cx - vp.offsetX) / vp.drawW,
    y: (cy - vp.offsetY) / vp.drawH,
  };
}

export interface RenderState {
  stage: StageConfig;
  mapImage: HTMLImageElement | null;
  towers: TowerInstance[];
  zombies: ZombieInstance[];
  projectiles: ProjectileInstance[];
  effects: VisualEffect[];
  floatingTexts: FloatingText[];
  selectedPadIndex: number | null;
  previewTowerType: TowerType | null;
  targetingSkill: boolean;
  pointerWorld: { x: number; y: number } | null;
  overdriveTimer: number;
  baseHp: number;
  maxBaseHp: number;
  baseHitFlash: number;
  funds: number;
  time: number;
  shakeOffset: { x: number; y: number };
  showDamageNumbers: boolean;
  armoryLevels: Record<TowerType, number>;
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  state: RenderState
) {
  const vp = computeViewportTransform(canvasW, canvasH);
  const scale = vp.drawW / 1280; // base 1280x720 reference scale

  ctx.save();
  ctx.fillStyle = '#14191F';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Camera shake
  ctx.translate(state.shakeOffset.x * scale, state.shakeOffset.y * scale);

  // 1. BACKGROUND LAYER: Edge-to-edge painted 3D cartoon battle map (fills ultra-wide 20:9 cleanly)
  if (state.mapImage && state.mapImage.complete && state.mapImage.naturalWidth > 0) {
    const imgRatio = state.mapImage.naturalWidth / state.mapImage.naturalHeight;
    const canvasRatio = canvasW / Math.max(1, canvasH);
    // Draw blurred/darkened edge extension only if ultra-wide so sides match terrain seamlessly
    if (Math.abs(canvasRatio - imgRatio) > 0.02) {
      let bgW = canvasW;
      let bgH = canvasW / imgRatio;
      if (bgH < canvasH) {
        bgH = canvasH;
        bgW = canvasH * imgRatio;
      }
      ctx.save();
      ctx.filter = 'brightness(0.55) blur(4px)';
      ctx.drawImage(state.mapImage, (canvasW - bgW) / 2, (canvasH - bgH) / 2, bgW, bgH);
      ctx.restore();
    }
    ctx.drawImage(state.mapImage, vp.offsetX, vp.offsetY, vp.drawW, vp.drawH);
  } else {
    // Rich tactical desert terrain fallback while image loads
    const g = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    g.addColorStop(0, '#5C4B38');
    g.addColorStop(1, '#3D3125');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // Subtle ambient atmosphere tint
  ctx.fillStyle = state.stage.ambientTint;
  ctx.fillRect(vp.offsetX, vp.offsetY, vp.drawW, vp.drawH);

  // 2. TACTICAL LANE CHEVRONS & SPAWN/BUNKER MARKERS
  drawRoadTacticalMarkers(ctx, vp, state, scale);

  // 3. BUILD PADS (Empty holographic armored mounts)
  drawBuildPads(ctx, vp, state, scale);

  // 4. SELECTED TOWER OR PREVIEW RANGE RING
  drawRangePreview(ctx, vp, state);

  // 5. DEPTH-SORTED 2.5D ENTITIES (Towers + Zombies sorted by Y coordinate for authentic 3D overlap!)
  const renderQueue: Array<{ y: number; draw: () => void }> = [];

  for (const tower of state.towers) {
    renderQueue.push({
      y: tower.y,
      draw: () => drawTower(ctx, vp, tower, state.overdriveTimer > 0, state.time, scale),
    });
  }

  for (const z of state.zombies) {
    if (z.dead) continue;
    renderQueue.push({
      y: z.y,
      draw: () => drawZombie(ctx, vp, z, state.time, scale),
    });
  }

  renderQueue.sort((a, b) => a.y - b.y);
  for (const item of renderQueue) {
    item.draw();
  }

  // 6. PROJECTILES
  for (const proj of state.projectiles) {
    drawProjectile(ctx, vp, proj, scale);
  }

  // 7. COMBAT VFX (Explosions, Rail Beams, Cryo Rings, Airstrike Jet, Sparks)
  for (const fx of state.effects) {
    drawEffect(ctx, vp, fx, scale);
  }

  // 8. AIRSTRIKE TARGETING RETICLE
  if (state.targetingSkill && state.pointerWorld) {
    const p = worldToCanvas(state.pointerWorld.x, state.pointerWorld.y, vp);
    const rad = 0.115 * vp.drawW;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 2.5 * scale;
    ctx.setLineDash([10 * scale, 6 * scale]);
    ctx.rotate(state.time * 1.4);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(-rad * 0.45, 0);
    ctx.lineTo(rad * 0.45, 0);
    ctx.moveTo(0, -rad * 0.45);
    ctx.lineTo(0, rad * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  // 9. FLOATING DAMAGE & GOLD NUMBERS
  if (state.showDamageNumbers) {
    for (const ft of state.floatingTexts) {
      const p = worldToCanvas(ft.x, ft.y, vp);
      const t = ft.age / ft.duration;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const rise = t * 32 * scale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `900 ${Math.round(ft.size * scale)}px "Chakra Petch", "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5 * scale;
      ctx.strokeStyle = 'rgba(12, 10, 9, 0.9)';
      ctx.strokeText(ft.text, p.x, p.y - rise);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, p.x, p.y - rise);
      ctx.restore();
    }
  }

  // 10. FOREGROUND ATMOSPHERE (Subtle edge vignette + warm drifting embers for 3-layer depth)
  drawForegroundDepth(ctx, canvasW, canvasH, state.time, scale);

  ctx.restore();
}

function drawRoadTacticalMarkers(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  state: RenderState,
  scale: number
) {
  const pts = state.stage.waypoints;
  if (pts.length < 2) return;

  // Subtle animated directional chevrons showing zombie march route
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
  ctx.lineWidth = 2.5 * scale;
  ctx.setLineDash([8 * scale, 16 * scale]);
  ctx.lineDashOffset = -state.time * 28 * scale;
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    const p = worldToCanvas(pt.x, pt.y, vp);
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  // Zombie Spawn Threat Portal indicator
  const sp = worldToCanvas(state.stage.spawnPos.x, state.stage.spawnPos.y, vp);
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.5);
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.2})`;
  ctx.beginPath();
  ctx.arc(0, 0, (20 + pulse * 7) * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F87171';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, 14 * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Skull/Danger chevron inside
  ctx.fillStyle = '#FEF2F2';
  ctx.font = `900 ${Math.round(11 * scale)}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('危', 0, 0.5 * scale);
  ctx.restore();

  // Command Bunker Defense Emblem at exit
  const bp = worldToCanvas(state.stage.bunkerPos.x, state.stage.bunkerPos.y, vp);
  const hpRatio = Math.max(0, state.baseHp / Math.max(1, state.maxBaseHp));
  ctx.save();
  ctx.translate(bp.x, bp.y);
  // Armored base ring
  ctx.fillStyle = state.baseHitFlash > 0 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, 24 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.baseHitFlash > 0 ? '#FCA5A5' : hpRatio > 0.4 ? '#4ADE80' : '#F59E0B';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, 24 * scale, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
  ctx.stroke();

  // Shield glyph + HP count
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${Math.round(13 * scale)}px "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.baseHp}`, 0, 1 * scale);
  ctx.restore();
}

function drawBuildPads(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  state: RenderState,
  scale: number
) {
  const occupied = new Set(state.towers.map((t) => t.padIndex));
  const minCost = 70;
  const canBuildAny = state.funds >= minCost;

  state.stage.buildPads.forEach((pad, idx) => {
    const p = worldToCanvas(pad.x, pad.y, vp);
    const isSelected = state.selectedPadIndex === idx;
    const isOccupied = occupied.has(idx);

    if (isOccupied && !isSelected) return;

    ctx.save();
    ctx.translate(p.x, p.y);

    if (isSelected) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 7);
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.ellipse(0, 0, (29 + pulse * 4) * scale, (19 + pulse * 2.5) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!isOccupied) {
      // 3D beveled octagonal steel tactical build pad
      ctx.fillStyle = 'rgba(15, 20, 26, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 4 * scale, 24 * scale, 15 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createLinearGradient(0, -14 * scale, 0, 14 * scale);
      grad.addColorStop(0, isSelected ? '#F59E0B' : '#475569');
      grad.addColorStop(1, isSelected ? '#B45309' : '#1E293B');
      ctx.fillStyle = grad;
      ctx.strokeStyle = isSelected ? '#FEF08A' : canBuildAny ? '#F59E0B' : '#64748B';
      ctx.lineWidth = (isSelected ? 2.6 : 1.8) * scale;

      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const rx = Math.cos(a) * 22 * scale;
        const ry = Math.sin(a) * 14 * scale;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center tactical "+" crosshair
      const pulseAlpha = canBuildAny ? 0.65 + 0.35 * Math.sin(state.time * 4 + idx) : 0.35;
      ctx.strokeStyle = isSelected ? '#FFFBEB' : `rgba(253, 224, 71, ${pulseAlpha})`;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(-6 * scale, 0);
      ctx.lineTo(6 * scale, 0);
      ctx.moveTo(0, -4.5 * scale);
      ctx.lineTo(0, 4.5 * scale);
      ctx.stroke();
    }

    ctx.restore();
  });
}

function drawRangePreview(ctx: CanvasRenderingContext2D, vp: ViewportTransform, state: RenderState) {
  if (state.selectedPadIndex === null) return;
  const pad = state.stage.buildPads[state.selectedPadIndex];
  if (!pad) return;

  const existingTower = state.towers.find((t) => t.padIndex === state.selectedPadIndex);
  let rangeNorm = 0;
  let accent = '#F59E0B';

  if (existingTower) {
    const bp = TOWER_BLUEPRINTS[existingTower.type];
    const armoryBonus = 1 + (state.armoryLevels[existingTower.type] || 0) * 0.04;
    rangeNorm = bp.range[existingTower.level - 1] * armoryBonus;
    accent = bp.accentColor;
  } else if (state.previewTowerType) {
    const bp = TOWER_BLUEPRINTS[state.previewTowerType];
    const armoryBonus = 1 + (state.armoryLevels[state.previewTowerType] || 0) * 0.04;
    rangeNorm = bp.range[0] * armoryBonus;
    accent = bp.accentColor;
  } else {
    return;
  }

  const p = worldToCanvas(pad.x, pad.y, vp);
  const radPx = rangeNorm * vp.drawW;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = `${accent}1F`;
  ctx.beginPath();
  ctx.arc(0, 0, radPx, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `${accent}B0`;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, radPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTower(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  tower: TowerInstance,
  overdrive: boolean,
  time: number,
  scale: number
) {
  const p = worldToCanvas(tower.x, tower.y, vp);
  const pop = 0.6 + 0.4 * Math.min(1, tower.buildAnim);
  const s = scale * pop;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Overdrive golden tactical aura
  if (overdrive) {
    ctx.save();
    ctx.rotate(time * 3);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 2.5 * s;
    ctx.setLineDash([8 * s, 5 * s]);
    ctx.beginPath();
    ctx.arc(0, 0, 29 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Contact AO shadow
  ctx.fillStyle = 'rgba(10, 12, 16, 0.55)';
  ctx.beginPath();
  ctx.ellipse(2 * s, 9 * s, 26 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiered 3D Concrete / Steel Bunker Pedestal
  const baseSideColor = tower.level === 3 ? '#78350F' : tower.level === 2 ? '#334155' : '#475569';
  const baseTopColor = tower.level === 3 ? '#D97706' : tower.level === 2 ? '#64748B' : '#7C8590';
  const trimColor = tower.level === 3 ? '#FDE047' : tower.level === 2 ? '#F59E0B' : '#CBD5E1';

  // Pedestal side extrusion (3D thickness)
  ctx.fillStyle = baseSideColor;
  ctx.strokeStyle = '#11161C';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.roundRect(-21 * s, -4 * s, 42 * s, 16 * s, 6 * s);
  ctx.fill();
  ctx.stroke();

  // Pedestal top plate
  ctx.fillStyle = baseTopColor;
  ctx.beginPath();
  ctx.roundRect(-21 * s, -12 * s, 42 * s, 17 * s, 6 * s);
  ctx.fill();
  ctx.stroke();

  // Rivets on corners
  ctx.fillStyle = trimColor;
  [
    [-15, -7],
    [15, -7],
    [-15, 0],
    [15, 0],
  ].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx * s, ry * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  });

  // Rotating 3D Stylized Turret Assembly
  ctx.save();
  ctx.translate(0, -6 * s);
  ctx.rotate(tower.angle);

  const recoilPx = tower.recoil * 6 * s;

  if (tower.type === 'GATLING') {
    // Gunner turret armor shield
    ctx.fillStyle = '#3F4F3B';
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.roundRect(-14 * s, -12 * s, 26 * s, 24 * s, 7 * s);
    ctx.fill();
    ctx.stroke();

    // Top olive highlight + hazard stripe
    ctx.fillStyle = '#657C58';
    ctx.beginPath();
    ctx.roundRect(-10 * s, -9 * s, 16 * s, 18 * s, 4 * s);
    ctx.fill();

    // Multi-barrels (2 at Lv1, 3 at Lv2/Lv3)
    const barrelOffsets = tower.level >= 2 ? [-6, 0, 6] : [-4, 4];
    barrelOffsets.forEach((by) => {
      ctx.fillStyle = '#27303A';
      ctx.strokeStyle = '#11161C';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.roundRect((6 - recoilPx) * s, (by - 2.3) * s, (21 + tower.level * 2) * s, 4.6 * s, 2 * s);
      ctx.fill();
      ctx.stroke();
    });

    // Brass barrel clamp
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 1.5 * s;
    ctx.fillRect((20 - recoilPx) * s, -8.5 * s, 4 * s, 17 * s);
    ctx.strokeRect((20 - recoilPx) * s, -8.5 * s, 4 * s, 17 * s);

    // Ammo drum box on side
    ctx.fillStyle = '#B45309';
    ctx.fillRect(-5 * s, -16 * s, 10 * s, 5 * s);
    ctx.strokeRect(-5 * s, -16 * s, 10 * s, 5 * s);

    // Muzzle flash
    if (tower.muzzleFlash > 0) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc((29 + tower.level * 2) * s, 0, (7 + Math.random() * 4) * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc((27 + tower.level * 2) * s, 0, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tower.type === 'MORTAR') {
    // Heavy crimson armored cupola
    ctx.fillStyle = '#7F1D1D';
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(-2 * s, -2 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();

    // Wide heavy howitzer barrel
    ctx.fillStyle = '#374151';
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.roundRect((-2 - recoilPx) * s, -7.5 * s, (24 + tower.level * 2) * s, 15 * s, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Heavy muzzle brake ring
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect((17 + tower.level * 2 - recoilPx) * s, -9 * s, 6 * s, 18 * s, 2 * s);
    ctx.fill();
    ctx.stroke();

    if (tower.muzzleFlash > 0) {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc((27 + tower.level * 2) * s, 0, 12 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tower.type === 'CRYO') {
    // Pressurized liquid nitrogen cylinder turret
    ctx.fillStyle = '#0369A1';
    ctx.strokeStyle = '#0B1320';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 13.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing ice tank core
    const glow = 0.7 + 0.3 * Math.sin(time * 6);
    ctx.fillStyle = `rgba(186, 230, 253, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Cryo nozzle + twin cooling fins
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(8 * s, -7 * s);
    ctx.lineTo((23 - recoilPx * 0.5) * s, -4 * s);
    ctx.lineTo((23 - recoilPx * 0.5) * s, 4 * s);
    ctx.lineTo(8 * s, 7 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (tower.muzzleFlash > 0) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.beginPath();
      ctx.arc(26 * s, 0, 10 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tower.type === 'RAILGUN') {
    // Sleek armored sniper housing
    ctx.fillStyle = '#3B0764';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.roundRect(-15 * s, -10 * s, 26 * s, 20 * s, 5 * s);
    ctx.fill();
    ctx.stroke();

    // Twin extended electromagnetic rails
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect((5 - recoilPx) * s, -7 * s, (27 + tower.level * 2) * s, 4.5 * s, 1.5 * s);
    ctx.roundRect((5 - recoilPx) * s, 2.5 * s, (27 + tower.level * 2) * s, 4.5 * s, 1.5 * s);
    ctx.fill();
    ctx.stroke();

    // Glowing plasma core strip between rails
    ctx.fillStyle = tower.muzzleFlash > 0 ? '#FFFFFF' : '#E879F9';
    ctx.fillRect((7 - recoilPx) * s, -2 * s, (23 + tower.level * 2) * s, 4 * s);

    // Capacitor core
    ctx.fillStyle = '#C084FC';
    ctx.beginPath();
    ctx.arc(-4 * s, 0, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Level star chevron pips below base
  for (let i = 0; i < tower.level; i++) {
    const px = ((i - (tower.level - 1) / 2) * 9) * s;
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.arc(px, 14 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawZombie(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  z: ZombieInstance,
  time: number,
  scale: number
) {
  const p = worldToCanvas(z.x, z.y, vp);
  const bp = ZOMBIE_BLUEPRINTS[z.type];
  const bob = Math.abs(Math.sin(z.walkPhase)) * 3.8 * scale;
  const sway = Math.sin(z.walkPhase) * 0.14;
  const dirX = Math.cos(z.facing) >= 0 ? 1 : -1;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Soft elliptical contact shadow
  const shadowR = z.type === 'BOSS' ? 24 : z.type === 'BRUTE' ? 17 : 12;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 6 * scale, shadowR * scale, shadowR * 0.48 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(sway);
  ctx.scale(dirX, 1);

  const outline = '#171311';
  const hitWhite = z.hitFlash > 0;
  const isChilled = z.freezeTimer > 0 || z.slowTimer > 0;

  if (z.type === 'WALKER') {
    // Torn olive jacket torso
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#60A5FA' : '#4D5D3B';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.roundRect(-7 * scale, -12 * scale, 14 * scale, 15 * scale, 4 * scale);
    ctx.fill();
    ctx.stroke();

    // Outstretched zombie arms
    ctx.strokeStyle = hitWhite ? '#FFFFFF' : '#84CC16';
    ctx.lineWidth = 4 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4 * scale, -7 * scale);
    ctx.lineTo(13 * scale, (-9 + Math.sin(z.walkPhase * 1.5) * 2) * scale);
    ctx.stroke();

    // Sculpted cartoon head
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#93C5FD' : '#84CC16';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(1 * scale, -19 * scale, 7.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing pale yellow eye
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(4.5 * scale, -20 * scale, 1.9 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (z.type === 'RUNNER') {
    // Forward-leaning lean agile sprinter
    ctx.rotate(0.28);
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#38BDF8' : '#9A3412';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.roundRect(-6 * scale, -11 * scale, 12 * scale, 13 * scale, 4 * scale);
    ctx.fill();
    ctx.stroke();

    // Dorsal feral spines on back
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-6 * scale, -9 * scale);
    ctx.lineTo(-12 * scale, -13 * scale);
    ctx.lineTo(-5 * scale, -4 * scale);
    ctx.closePath();
    ctx.fill();

    // Sharp feral head
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#7DD3FC' : '#A3B18A';
    ctx.beginPath();
    ctx.ellipse(3 * scale, -17 * scale, 7 * scale, 6 * scale, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FF4500';
    ctx.beginPath();
    ctx.arc(6.5 * scale, -17.5 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (z.type === 'BRUTE') {
    // Broad juggernaut body
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#60A5FA' : '#334155';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.roundRect(-12 * scale, -20 * scale, 24 * scale, 23 * scale, 6 * scale);
    ctx.fill();
    ctx.stroke();

    // Cracked SWAT riot helmet
    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#1E293B';
    ctx.beginPath();
    ctx.arc(0, -25 * scale, 9.5 * scale, Math.PI, 0);
    ctx.lineTo(9.5 * scale, -21 * scale);
    ctx.lineTo(-9.5 * scale, -21 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing crimson eye slit
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(1 * scale, -25 * scale, 7 * scale, 2.5 * scale);

    // Heavy dented steel Riot Shield in front!
    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#64748B';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.roundRect(7 * scale, -22 * scale, 9 * scale, 24 * scale, 3 * scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(9 * scale, -14 * scale, 5 * scale, 3 * scale);
  } else if (z.type === 'SPITTER') {
    // Glowing toxic acid sacs on back
    const pulse = 1 + 0.14 * Math.sin(time * 9 + z.walkPhase);
    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#4ADE80';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(-8 * scale, -14 * scale, 7.5 * pulse * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-5 * scale, -6 * scale, 5.5 * pulse * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hunched body & glowing green head
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#38BDF8' : '#365314';
    ctx.beginPath();
    ctx.roundRect(-6 * scale, -13 * scale, 13 * scale, 15 * scale, 5 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#84CC16';
    ctx.beginPath();
    ctx.arc(4 * scale, -18 * scale, 7.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#DCFCE7';
    ctx.beginPath();
    ctx.arc(7 * scale, -19 * scale, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (z.type === 'BOMBER') {
    // Strapped crimson explosive fuel barrel on back!
    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#DC2626';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.3 * scale;
    ctx.beginPath();
    ctx.roundRect(-14 * scale, -22 * scale, 11 * scale, 19 * scale, 3 * scale);
    ctx.fill();
    ctx.stroke();
    // Yellow warning stripe on barrel
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(-13 * scale, -15 * scale, 9 * scale, 3.2 * scale);

    // Flickering spark fuse
    const spark = 3 + Math.random() * 3;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-9 * scale, -25 * scale, spark * scale, 0, Math.PI * 2);
    ctx.fill();

    // Yellow hazmat suit body & visor helmet
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#60A5FA' : '#CA8A04';
    ctx.beginPath();
    ctx.roundRect(-5 * scale, -14 * scale, 14 * scale, 17 * scale, 5 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#EAB308';
    ctx.beginPath();
    ctx.arc(2 * scale, -21 * scale, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(2 * scale, -24 * scale, 7 * scale, 5 * scale, 2 * scale);
    ctx.fill();
  } else if (z.type === 'BOSS') {
    // Towering Mutant Titan Boss
    ctx.fillStyle = hitWhite ? '#FFFFFF' : isChilled ? '#3B82F6' : '#7F1D1D';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.roundRect(-19 * scale, -34 * scale, 38 * scale, 36 * scale, 10 * scale);
    ctx.fill();
    ctx.stroke();

    // Spiked scrap-iron shoulder pauldrons
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(-16 * scale, -28 * scale, 10 * scale, 0, Math.PI * 2);
    ctx.arc(16 * scale, -28 * scale, 10 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiked heavy wrecking arm
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(14 * scale, -18 * scale, 16 * scale, 10 * scale, 4 * scale);
    ctx.fill();
    ctx.stroke();

    // Horned titan head & glowing golden-crimson visor
    ctx.fillStyle = hitWhite ? '#FFFFFF' : '#991B1B';
    ctx.beginPath();
    ctx.arc(2 * scale, -40 * scale, 12.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.roundRect(2 * scale, -43 * scale, 10 * scale, 4 * scale, 1.5 * scale);
    ctx.fill();
  }

  // Frozen crystal shell overlay when Cryo Nova active
  if (z.freezeTimer > 0) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(-12 * scale, 4 * scale);
    ctx.lineTo(-8 * scale, -24 * scale);
    ctx.lineTo(2 * scale, -30 * scale);
    ctx.lineTo(12 * scale, -20 * scale);
    ctx.lineTo(10 * scale, 4 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Crisp HP bar above damaged zombies (and always above Boss/Brute)
  if (z.hp < z.maxHp || z.type === 'BOSS') {
    const barW = (z.type === 'BOSS' ? 46 : z.type === 'BRUTE' ? 30 : 22) * scale;
    const barH = (z.type === 'BOSS' ? 6 : 4) * scale;
    const barY = (z.type === 'BOSS' ? -60 : z.type === 'BRUTE' ? -42 : -33) * scale;
    const ratio = Math.max(0, z.hp / z.maxHp);

    ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
    ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = z.type === 'BOSS' ? '#EF4444' : ratio > 0.5 ? '#22C55E' : ratio > 0.25 ? '#F59E0B' : '#EF4444';
    ctx.fillRect(-barW / 2, barY, barW * ratio, barH);
    // Subtle armor marker for armored zombies
    if (bp.armor >= 0.2) {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-barW / 2 - 4 * scale, barY, 3 * scale, barH);
    }
  }

  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  proj: ProjectileInstance,
  scale: number
) {
  const p = worldToCanvas(proj.x, proj.y, vp);
  const t = proj.progress;

  ctx.save();
  if (proj.towerType === 'GATLING') {
    const prevX = proj.startX + (proj.targetX - proj.startX) * Math.max(0, t - 0.14);
    const prevY = proj.startY + (proj.targetY - proj.startY) * Math.max(0, t - 0.14);
    const pp = worldToCanvas(prevX, prevY, vp);
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pp.x, pp.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  } else if (proj.towerType === 'MORTAR') {
    // Parabolic artillery arc height!
    const arcHeight = Math.sin(t * Math.PI) * 68 * scale;
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 6 * scale, 3 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing mortar bomb
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(p.x, p.y - arcHeight, 6.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(p.x - 1 * scale, p.y - arcHeight - 1 * scale, 2.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.towerType === 'CRYO') {
    ctx.fillStyle = '#E0F2FE';
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 10 * scale;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.towerType === 'RAILGUN') {
    ctx.fillStyle = '#F5D0FE';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEffect(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  fx: VisualEffect,
  scale: number
) {
  const t = Math.min(1, fx.age / fx.duration);
  const inv = 1 - t;
  const p = worldToCanvas(fx.x, fx.y, vp);

  ctx.save();

  if (fx.kind === 'EXPLOSION') {
    const r = fx.radius * vp.drawW * (0.35 + 0.85 * Math.pow(t, 0.5));
    // Shockwave ring
    ctx.strokeStyle = `rgba(254, 240, 138, ${inv * 0.9})`;
    ctx.lineWidth = 4 * inv * scale;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();

    // Fireball core
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, `rgba(255, 251, 235, ${inv})`);
    g.addColorStop(0.4, `rgba(251, 146, 60, ${inv * 0.9})`);
    g.addColorStop(0.8, `rgba(220, 38, 38, ${inv * 0.55})`);
    g.addColorStop(1, 'rgba(30, 20, 15, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.kind === 'CRYO_RING') {
    const r = fx.radius * vp.drawW * (0.2 + 0.9 * t);
    ctx.fillStyle = `rgba(56, 189, 248, ${inv * 0.25})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(224, 242, 254, ${inv * 0.95})`;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'RAIL_BEAM' && fx.x2 !== undefined && fx.y2 !== undefined) {
    const p2 = worldToCanvas(fx.x2, fx.y2, vp);
    ctx.strokeStyle = `rgba(192, 132, 252, ${inv * 0.85})`;
    ctx.lineWidth = 9 * inv * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${inv})`;
    ctx.lineWidth = 3 * inv * scale;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  } else if (fx.kind === 'HIT_SPARK' || fx.kind === 'BLOOD_POOF') {
    const r = fx.radius * scale * (0.5 + t);
    ctx.fillStyle = fx.color;
    ctx.globalAlpha = inv;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.kind === 'BUILD_DUST') {
    const r = (18 + 26 * t) * scale;
    ctx.strokeStyle = `rgba(253, 224, 71, ${inv * 0.9})`;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'AIRSTRIKE_JET') {
    // Sweeping dark A-10 warthog jet silhouette flying diagonally across target!
    const jetX = p.x + (t - 0.5) * 900 * scale;
    const jetY = p.y - (t - 0.5) * 320 * scale;
    ctx.save();
    ctx.translate(jetX, jetY);
    ctx.rotate(-0.34);
    ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
    // Fuselage & straight wings
    ctx.beginPath();
    ctx.moveTo(54 * scale, 0);
    ctx.lineTo(-40 * scale, -8 * scale);
    ctx.lineTo(-50 * scale, 0);
    ctx.lineTo(-40 * scale, 8 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-12 * scale, -56 * scale, 22 * scale, 112 * scale);
    ctx.fillRect(-44 * scale, -22 * scale, 12 * scale, 44 * scale);
    ctx.restore();
  }

  ctx.restore();
}

function drawForegroundDepth(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  time: number,
  scale: number
) {
  // Subtle cinematic edge vignette (keeps center 100% crisp and bright!)
  const vg = ctx.createRadialGradient(
    canvasW * 0.5,
    canvasH * 0.5,
    canvasW * 0.36,
    canvasW * 0.5,
    canvasH * 0.5,
    canvasW * 0.68
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10, 12, 16, 0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle drifting foreground warm embers along outer periphery
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const seed = i * 97.3;
    const px = ((seed * 13 + time * (18 + (i % 4) * 6)) % (canvasW + 40)) - 20;
    const py = canvasH - ((seed * 17 + time * (22 + (i % 3) * 8)) % (canvasH + 40));
    // Keep embers gentle and unobtrusive
    ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.42)' : 'rgba(249, 115, 22, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, (1.8 + (i % 2)) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
