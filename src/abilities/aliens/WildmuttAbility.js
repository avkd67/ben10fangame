/**
 * FILE: src/abilities/aliens/WildmuttAbility.js
 * SCOPO: Gestisce il moveset di Wildmutt (ruggito sonico frontale su F e balzo ferino su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Wildmutt
const WILDMUTT_PARAMS = {
    roarRange: 6.5,               // Ampiezza d'area (lunghezza del ruggito sonico)
    roarAngle: Math.PI / 3.5,     // Ampiezza d'area (apertura angolare del ruggito)
    roarCastDelay: 6,             // Tempo d'attesa prima dell'attacco (frame di caricamento)
    roarKnockback: 2.3,           // Spinta del ruggito sonico
    pounceDistance: 6.2,          // Velocità / distanza dello scatto ferino su SHIFT
    pounceWidth: 2.4,             // Ampiezza d'area laterale del balzo
    colorHex: 0xe67e22            // Colore visivo dell'onda sonora
};

export class WildmuttAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(WILDMUTT_PARAMS.roarCastDelay, () => {
            SkillPool.emitCone(this.game, player, {
                dmg: secDmg,
                range: WILDMUTT_PARAMS.roarRange,
                angle: WILDMUTT_PARAMS.roarAngle,
                colorHex: WILDMUTT_PARAMS.colorHex,
                knockback: WILDMUTT_PARAMS.roarKnockback
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        SkillPool.dash(this.game, player, {
            distance: WILDMUTT_PARAMS.pounceDistance,
            dmg: shiftDmg,
            hitWidth: WILDMUTT_PARAMS.pounceWidth,
            colorHex: WILDMUTT_PARAMS.colorHex,
            knockback: 2.0
        });
    }
}
