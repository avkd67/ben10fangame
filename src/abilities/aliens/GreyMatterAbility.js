/**
 * FILE: src/abilities/aliens/GreyMatterAbility.js
 * SCOPO: Gestisce il moveset di Grey Matter (impulso galvanico di precisione su F
 * e scarica neurale ad area ravvicinata su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Grey Matter
const GREY_MATTER_PARAMS = {
    shotSpeed: 0.52,              // Velocità del raggio galvanico
    shotRadius: 1.1,              // Ampiezza d'area del colpo di precisione
    shotCastDelay: 4,             // Tempo d'attesa prima dell'attacco (frame di mira)
    pulseRadius: 4.2,             // Ampiezza d'area dell'impulso EMP su SHIFT
    colorHex: 0x2ecc71            // Colore verde galvanico
};

export class GreyMatterAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(GREY_MATTER_PARAMS.shotCastDelay, () => {
            SkillPool.shootProjectile(this.game, player, {
                dmg: secDmg,
                speed: GREY_MATTER_PARAMS.shotSpeed,
                life: 90,
                hitRadius: GREY_MATTER_PARAMS.shotRadius,
                colorHex: GREY_MATTER_PARAMS.colorHex,
                spawnHeight: 0.55
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        SkillPool.shockwave(this.game, player, {
            dmg: shiftDmg,
            radius: GREY_MATTER_PARAMS.pulseRadius,
            colorHex: GREY_MATTER_PARAMS.colorHex,
            knockback: 2.2
        });
    }
}
