/**
 * FILE: src/abilities/aliens/GreyMatterAbility.js
 * SCOPO: Gestisce il moveset di Grey Matter (impulso galvanico di precisione su F
 * e scarica neurale ad area ravvicinata su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const GREY_MATTER_ABILITIES = {
    primary:   { name: 'Tiny Punch',   cooldown: 0.35 },
    secondary: { name: 'Galvan Laser', cooldown: 4.5  },
    shift:     { name: '—',            cooldown: 0, hasShift: false }
};

const GREY_MATTER_PARAMS = {
    shotSpeed: 0.62,
    shotRadius: 1.15,
    shotCastDelay: 3,
    laserDamage: 2800,
    colorHex: 0x2ecc71
};

export class GreyMatterAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, GREY_MATTER_ABILITIES);
    }

    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || GREY_MATTER_PARAMS.laserDamage;
        this.scheduleCast(GREY_MATTER_PARAMS.shotCastDelay, () => {
            SkillPool.shootProjectile(this.game, player, {
                dmg: secDmg,
                speed: GREY_MATTER_PARAMS.shotSpeed,
                life: 95,
                hitRadius: GREY_MATTER_PARAMS.shotRadius,
                colorHex: GREY_MATTER_PARAMS.colorHex,
                spawnHeight: 0.55
            });
        });
    }

    onShiftPress(player) {}
}