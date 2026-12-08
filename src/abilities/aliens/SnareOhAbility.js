/**
 * FILE: src/abilities/aliens/SnareOhAbility.js
 * SCOPO: Gestisce il moveset di Snare-oh (dardo maledetto su F e oscillazione aerea con bende su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Snare-oh
const SNARE_OH_PARAMS = {
    boltSpeed: 0.42,              // Velocità del dardo maledetto
    boltRadius: 1.4,              // Ampiezza d'area del dardo
    boltCastDelay: 6,             // Tempo d'attesa prima dell'attacco (frame)
    tetherColor: 0xf4d03f         // Colore dorato delle bende per lo Swing
};

export class SnareOhAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(SNARE_OH_PARAMS.boltCastDelay, () => {
            SkillPool.shootProjectile(this.game, player, {
                dmg: secDmg,
                speed: SNARE_OH_PARAMS.boltSpeed,
                life: 90,
                hitRadius: SNARE_OH_PARAMS.boltRadius,
                colorHex: SNARE_OH_PARAMS.tetherColor
            });
        });
    }

    onShiftPress(player) {
        player.startSwing(SNARE_OH_PARAMS.tetherColor);
    }
}
