// Player and protagonist tunables (doc 4.2, 6.1). Meters, seconds. Same verbs for both leads; flavor differs.
export const PLAYER = {
  radius: 0.34, height: 1.76, stepUp: 0.55, gravity: 19, maxFall: 40,
  accelGround: 32, accelAir: 5, friction: 14,
  walk: 1.7, jog: 4.3, sprint: 6.7, crouch: 1.7, aimWalk: 2.4,
  jump: 4.7, vaultHeight: 1.25, climbHeight: 2.1, fallDamageSpeed: 12, fallDeathSpeed: 26,
  swim: 1.9, swimSprint: 2.7, swimDepth: 1.15, breath: 35,
  sprintStamina: 22, staminaRegen: 8,
  health: 100, armorMax: 100, regenTo: 30, regenDelay: 6, regenRate: 4,
  interactRange: 2.6, vehicleEnterRange: 4.2, enterTime: 0.45, exitTime: 0.35,
};
export const LEADS = {
  cami: {
    id: 'cami', name: 'Camila Ortega', short: 'Cami', sprintMul: 1.03, vaultMul: 0.85, noiseMul: 0.82, landHeavy: 0.9, meleeMul: 1.0,
    pistolSkill: 1.12, shotgunSkill: 1.0, dirtGrip: 1.0, look: { skin: '#b07a52', shirt: '#e9dfc8', jacket: '#3d5a6c', pants: '#2b3140', shoes: '#5a3f2e', hair: '#1c1410', hairStyle: 'ponytail', build: 0.93, height: 0.97 },
  },
  wade: {
    id: 'wade', name: 'Wade Harlan', short: 'Wade', sprintMul: 0.97, vaultMul: 1.0, noiseMul: 1.0, landHeavy: 1.2, meleeMul: 1.18,
    pistolSkill: 1.0, shotgunSkill: 1.12, dirtGrip: 1.12, look: { skin: '#d9a98a', shirt: '#b8432f', jacket: null, pants: '#3a3f4a', shoes: '#2a2622', hair: '#6b4a32', hairStyle: 'cap', hat: '#2a3a5a', build: 1.08, height: 1.02 },
  },
};
