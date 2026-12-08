/**
 * FILE: src/abilities/aliens/RipjawsAbility.js
 * SCOPO: Gestisce il moveset di Ripjaws (getto d'acqua ad alta pressione su F
 * e scatto predatore su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Ripjaws
const RIPJAWS_PARAMS = {
    jetSpeed: 0.46,               // Velocità del getto idrico
    jetRadius: 1.4,               // Ampiezza d'area del proiettile d'acqua
    jetCastDelay: 5,              // Tempo d'attesa prima dell'attacco (frame)
    lungeDistance: 5.8,           // Velocità / distanza dello scatto predatore su SHIFT
    lungeWidth: 2.2,              // Ampiezza d'area del morso in scatto
    colorHex: 0x2980b9            // Colore blu abissale
};

export class RipjawsAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(RIPJAWS_PARAMS.jetCastDelay, () => {
            SkillPool.shootProjectile(this.game, player, {
                dmg: secDmg,
                speed: RIPJAWS_PARAMS.jetSpeed,
                life: 85,
                hitRadius: RIPJAWS_PARAMS.jetRadius,
                colorHex: RIPJAWS_PARAMS.colorHex
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        SkillPool.dash(this.game, player, {
            distance: RIPJAWS_PARAMS.lungeDistance,
            dmg: shiftDmg,
            hitWidth: RIPJAWS_PARAMS.lungeWidth,
            colorHex: RIPJAWS_PARAMS.colorHex,
            knockback: 1.8
        });
    }
}
