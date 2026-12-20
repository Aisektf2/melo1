import * as THREE from 'three';
import type { VehicleKind } from '../game/types';

export interface MirrorTargetSize {
  width: number;
  height: number;
}

export interface CarBodyMirrorUniforms {
  tCarMirror: { value: THREE.Texture };
  uCarMirrorViewProj: { value: THREE.Matrix4 };
  uCarMirrorStrength: { value: number };
  uCarMirrorTexel: { value: THREE.Vector2 };
  uCarMirrorNight: { value: number };
  uCarMirrorWetness: { value: number };
}

/**
 * Computes a lightweight quarter-resolution mirror render target size preserving aspect ratio.
 * Capped at 320×180 on hardware GPUs and 192×108 on software WebGL so capture cost stays tiny.
 */
export function computeMirrorTargetSize(
  renderWidth: number,
  renderHeight: number,
  isSoftwareGl: boolean
): MirrorTargetSize {
  const safeW = Math.max(32, Math.round(renderWidth));
  const safeH = Math.max(32, Math.round(renderHeight));
  const maxW = isSoftwareGl ? 192 : 320;
  const maxH = isSoftwareGl ? 108 : 180;

  let w = Math.max(32, Math.round(safeW * 0.25));
  let h = Math.max(32, Math.round(safeH * 0.25));

  if (w > maxW || h > maxH) {
    const scale = Math.min(maxW / w, maxH / h);
    w = Math.max(32, Math.round(w * scale));
    h = Math.max(32, Math.round(h * scale));
  }
  return { width: w, height: h };
}

/**
 * Returns the base clearcoat screen-mirror gloss multiplier for a vehicle kind.
 * Painted wooden chivas reflect noticeably less than glossy automotive clearcoat.
 */
export function getVehicleMirrorGloss(kind: VehicleKind): number {
  switch (kind) {
    case 'chiva':
      return 0.42;
    case 'police':
      return 1.08;
    case 'taxi':
    case 'zapatico':
      return 0.96;
    case 'suv':
      return 0.92;
    case 'moto':
      return 0.88;
    case 'sedan':
    default:
      return 1.0;
  }
}

/**
 * Computes per-vehicle mirror gloss accounting for chassis wear and scorch damage.
 */
export function computeDamagedMirrorGloss(
  kind: VehicleKind,
  hp: number,
  maxHp: number,
  exploded: boolean
): number {
  if (exploded) return 0;
  const base = getVehicleMirrorGloss(kind);
  const safeMax = Math.max(1, maxHp);
  const ratio = Math.max(0, Math.min(1, 1 - hp / safeMax));
  return base * (1 - ratio * 0.55);
}

/**
 * Converts the user graphics slider (0..100) into a subtle linear shader blend strength.
 * Keeps reflections restrained ("reflejo ligero") even near the top of the range.
 */
export function computeCarMirrorUniformStrength(
  settingPercent: number,
  mirrorReady: boolean
): number {
  if (!mirrorReady) return 0;
  if (!Number.isFinite(settingPercent) || settingPercent <= 0) return 0;
  const clamped = Math.max(0, Math.min(100, settingPercent));
  return (clamped / 100) * 0.68;
}

// 1x1 black fallback DataTexture shared by all car materials when mirror capture is inactive
const _fallbackData = new Uint8Array([0, 0, 0, 255]);
const _fallbackBlackTex = new THREE.DataTexture(_fallbackData, 1, 1, THREE.RGBAFormat);
_fallbackBlackTex.needsUpdate = true;

let _sharedUniforms: CarBodyMirrorUniforms | null = null;

/**
 * Returns the single shared uniform set bound into every vehicle `bodyMat`.
 * Updating these values once per frame updates all visible cars with zero per-entity overhead.
 */
export function getSharedCarBodyMirrorUniforms(): CarBodyMirrorUniforms {
  if (!_sharedUniforms) {
    _sharedUniforms = {
      tCarMirror: { value: _fallbackBlackTex },
      uCarMirrorViewProj: { value: new THREE.Matrix4() },
      uCarMirrorStrength: { value: 0 },
      uCarMirrorTexel: { value: new THREE.Vector2(1 / 160, 1 / 90) },
      uCarMirrorNight: { value: 0 },
      uCarMirrorWetness: { value: 0 },
    };
  }
  return _sharedUniforms;
}

export function getCarBodyMirrorFallbackTexture(): THREE.Texture {
  return _fallbackBlackTex;
}

/**
 * Resets shared mirror uniforms back to the safe black fallback (e.g., on target dispose,
 * camera teleport, or engine unmount) so WebGL never samples a freed render target.
 */
export function resetCarBodyMirrorUniforms(): void {
  if (!_sharedUniforms) return;
  _sharedUniforms.tCarMirror.value = _fallbackBlackTex;
  _sharedUniforms.uCarMirrorStrength.value = 0;
}
