/**
 * FILE: src/abilities/aliens/WayBigAbility.js
 * SCOPO: Gestisce il moveset colossale di Way Big (raggio cosmico a cono su F
 * e onda d'urto titanica ad area su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Way Big
const WAY_BIG_PARAMS = {
    rayRange: 11.5,               // Ampiezza d'area (lunghezza del raggio cosmico su F)
    rayAngle: Math.PI / 3.8,      // Ampiezza d'area (larghezza del raggio cosmico)
    rayCastDelay: 14,             // Tempo d'attesa prima dell'attacco (frame di carica cosmica)
    stompRadius: 8.5,             // Ampiezza d'area (raggio dell'onda d'urto titanica su SHIFT)
    stompCastDelay: 12,           // Tempo d'attesa prima del pestone titanico
    stompKnockback: 4.2,          // Spinta colossale
    colorHex: 0x00ffff            // Colore ciano cosmico To'kustar
};

export class WayBigAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 2000;
        this.scheduleCast(WAY_BIG_PARAMS.rayCastDelay, () => {
            SkillPool.emitCone(this.game, player, {
                dmg: secDmg,
                range: WAY_BIG_PARAMS.rayRange,
                angle: WAY_BIG_PARAMS.rayAngle,
                colorHex: WAY_BIG_PARAMS.colorHex,
                knockback: 3.4
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 2000;
        this.scheduleCast(WAY_BIG_PARAMS.stompCastDelay, () => {
            SkillPool.shockwave(this.game, player, {
                dmg: shiftDmg,
                radius: WAY_BIG_PARAMS.stompRadius,
                colorHex: 0xc0392b,
                knockback: WAY_BIG_PARAMS.stompKnockback
            });
        });
    }
}
