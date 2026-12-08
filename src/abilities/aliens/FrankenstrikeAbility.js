/**
 * FILE: src/abilities/aliens/FrankenstrikeAbility.js
 * SCOPO: Gestisce il moveset di Frankenstrike: fulmine elettromagnetico pesante a catena su F
 * e scarica elettrica ad area attorno ai condensatori dorsali su SHIFT.
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Frankenstrike
const FRANKENSTRIKE_PARAMS = {
    lightningRange: 9.0,          // Gittata del primo arco elettrico su F
    chainRadius: 5.2,             // Ampiezza d'area del rimbalzo tra nemici vicini
    maxChains: 2,                 // Numero massimo di nemici colpiti a catena (fulmine pesante)
    lightningCastDelay: 8,        // Tempo d'attesa prima dell'attacco (frame di carica elettrica)
    lightningKnockback: 2.1,      // Spinta del fulmine pesante
    surgeRadius: 5.2,             // Ampiezza d'area (raggio della scarica ad area su SHIFT)
    surgeKnockback: 2.8,          // Spinta della scarica su SHIFT
    colorHex: 0x3498db            // Colore blu elettrico Transyliano
};

export class FrankenstrikeAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(FRANKENSTRIKE_PARAMS.lightningCastDelay, () => {
            SkillPool.castLightning(this.game, player, {
                dmg: secDmg,
                range: FRANKENSTRIKE_PARAMS.lightningRange,
                chainRange: FRANKENSTRIKE_PARAMS.chainRadius,
                maxChains: FRANKENSTRIKE_PARAMS.maxChains,
                colorHex: FRANKENSTRIKE_PARAMS.colorHex,
                knockback: FRANKENSTRIKE_PARAMS.lightningKnockback
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        SkillPool.shockwave(this.game, player, {
            dmg: shiftDmg,
            radius: FRANKENSTRIKE_PARAMS.surgeRadius,
            colorHex: FRANKENSTRIKE_PARAMS.colorHex,
            knockback: FRANKENSTRIKE_PARAMS.surgeKnockback
        });
    }
}
