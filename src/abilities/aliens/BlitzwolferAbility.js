/**
 * FILE: src/abilities/aliens/BlitzwolferAbility.js
 * SCOPO: Gestisce il moveset di Blitzwolfer (ululato ultrasonico a cono su F e scatto lupesco su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Blitzwolfer
const BLITZWOLFER_PARAMS = {
    howlRange: 7.4,               // Ampiezza d'area (lunghezza dell'ululato ultrasonico)
    howlAngle: Math.PI / 4,       // Ampiezza d'area (apertura angolare del cono sonoro)
    howlCastDelay: 9,             // Tempo d'attesa prima dell'attacco (frame per aprire il muso)
    howlKnockback: 2.5,           // Spinta dell'ululato
    dashDistance: 6.0,            // Velocità / distanza dello scatto su SHIFT
    dashWidth: 2.2,               // Ampiezza d'area dello scatto
    colorHex: 0x2ecc71            // Colore verde ultrasonico
};

export class BlitzwolferAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(BLITZWOLFER_PARAMS.howlCastDelay, () => {
            SkillPool.emitCone(this.game, player, {
                dmg: secDmg,
                range: BLITZWOLFER_PARAMS.howlRange,
                angle: BLITZWOLFER_PARAMS.howlAngle,
                colorHex: BLITZWOLFER_PARAMS.colorHex,
                knockback: BLITZWOLFER_PARAMS.howlKnockback
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        SkillPool.dash(this.game, player, {
            distance: BLITZWOLFER_PARAMS.dashDistance,
            dmg: shiftDmg,
            hitWidth: BLITZWOLFER_PARAMS.dashWidth,
            colorHex: BLITZWOLFER_PARAMS.colorHex,
            knockback: 1.8
        });
    }
}
