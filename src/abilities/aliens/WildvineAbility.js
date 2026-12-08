/**
 * FILE: src/abilities/aliens/WildvineAbility.js
 * SCOPO: Gestisce il moveset di Wildvine (bomba di semi esplosiva su F e Sky-Swing con liana su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Wildvine
const WILDVINE_PARAMS = {
    seedSpeed: 0.38,              // Velocità della bomba di semi
    seedRadius: 1.6,              // Ampiezza d'area dell'esplosione del seme
    seedCastDelay: 7,             // Tempo d'attesa prima dell'attacco (frame di lancio)
    tetherColor: 0x27ae60         // Colore verde della liana per lo Sky-Swing
};

export class WildvineAbility extends BaseAlienAbility {
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        this.scheduleCast(WILDVINE_PARAMS.seedCastDelay, () => {
            SkillPool.shootProjectile(this.game, player, {
                dmg: secDmg,
                speed: WILDVINE_PARAMS.seedSpeed,
                life: 85,
                hitRadius: WILDVINE_PARAMS.seedRadius,
                colorHex: WILDVINE_PARAMS.tetherColor
            });
        });
    }

    onShiftPress(player) {
        player.startSwing(WILDVINE_PARAMS.tetherColor);
    }
}
