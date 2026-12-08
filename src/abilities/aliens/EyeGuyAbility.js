/**
 * FILE: src/abilities/aliens/EyeGuyAbility.js
 * SCOPO: Gestisce il moveset di Eye Guy (esplosione oculare a 360° su Hold-E,
 * ampio cono di raggi energetici su F e raggio congelante/esplosivo su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Eye Guy
const EYE_GUY_PARAMS = {
    coneRange: 7.2,               // Ampiezza d'area (lunghezza del cono ottico su F)
    coneAngle: Math.PI / 3,       // Ampiezza d'area (apertura molto ampia dei molteplici occhi)
    coneCastDelay: 6,             // Tempo d'attesa prima dell'attacco (frame)
    burstRadius: 4.8,             // Ampiezza d'area dell'esplosione ottica a 360° su SHIFT
    colorHex: 0xf1c40f            // Colore giallo-oro ottico
};

export class EyeGuyAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(EYE_GUY_PARAMS.coneCastDelay, () => {
            SkillPool.emitCone(this.game, player, {
                dmg: secDmg,
                range: EYE_GUY_PARAMS.coneRange,
                angle: EYE_GUY_PARAMS.coneAngle,
                colorHex: EYE_GUY_PARAMS.colorHex,
                knockback: 2.1
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        SkillPool.shockwave(this.game, player, {
            dmg: shiftDmg,
            radius: EYE_GUY_PARAMS.burstRadius,
            colorHex: EYE_GUY_PARAMS.colorHex,
            knockback: 2.4
        });
    }
}
