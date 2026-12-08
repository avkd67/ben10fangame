/**
 * FILE: src/abilities/aliens/FourArmsAbility.js
 * SCOPO: Lancia un masso (boulder) con tasto destro / F.
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const FOURARMS_PARAMS = {
    boulderSpeed: 0.34,
    boulderRadius: 2.2,
    colorHex: 0x8d6e63
};

export class FourArmsAbility extends BaseAlienAbility {
    onSecondary(player) {
        SkillPool.shootProjectile(this.game, player, {
            dmg: player.activeAlien.secondaryDmg || 1200,
            speed: FOURARMS_PARAMS.boulderSpeed,
            life: 95,
            hitRadius: FOURARMS_PARAMS.boulderRadius,
            colorHex: FOURARMS_PARAMS.colorHex,
            isBoulder: true,
            spawnHeight: 1.2
        });
    }
}