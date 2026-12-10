/**
 * FILE: src/abilities/aliens/BuzzshockAbility.js
 * SCOPO: Template pronto per Buzzshock: fulmine rapido ad alta catena (fino a 5 rimbalzi) su F
 * e scatto elettrico istantaneo su SHIFT, con feeling rapido e scattante.
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const BUZZSHOCK_ABILITIES = {
    primary:   { name: 'Spark Jab',         cooldown: 0.30 },
    secondary: { name: '5-Chain Lightning', cooldown: 3.5  },
    shift:     { name: 'Volt Dash',         cooldown: 5.0  }
};

// Parametri personalizzabili di Buzzshock
const BUZZSHOCK_PARAMS = {
    lightningRange: 10.5,         // Gittata del fulmine rapido su F
    chainRadius: 6.5,             // Ampiezza d'area del rimbalzo (molto ampia)
    maxChains: 5,                 // Numero massimo di rimbalzi a catena (5 nemici!)
    lightningCastDelay: 2,        // Tempo d'attesa prima dell'attacco (quasi istantaneo)
    lightningKnockback: 0.9,      // Spinta leggera per mantenere i nemici vicini alla catena
    dashDistance: 6.8,            // Velocità / distanza dello scatto elettrico su SHIFT
    dashWidth: 2.4,               // Ampiezza d'area dello scatto elettrico
    colorHex: 0x00ff88            // Colore verde elettrico Nosedeeniano
};

export class BuzzshockAbility extends BaseAlienAbility {
    
    constructor(game) {
        super(game, BUZZSHOCK_ABILITIES);
    }
    
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 900;
        this.scheduleCast(BUZZSHOCK_PARAMS.lightningCastDelay, () => {
            SkillPool.castLightning(this.game, player, {
                dmg: secDmg,
                range: BUZZSHOCK_PARAMS.lightningRange,
                chainRange: BUZZSHOCK_PARAMS.chainRadius,
                maxChains: BUZZSHOCK_PARAMS.maxChains,
                colorHex: BUZZSHOCK_PARAMS.colorHex,
                knockback: BUZZSHOCK_PARAMS.lightningKnockback
            });
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 900;
        SkillPool.dash(this.game, player, {
            distance: BUZZSHOCK_PARAMS.dashDistance,
            dmg: shiftDmg,
            hitWidth: BUZZSHOCK_PARAMS.dashWidth,
            colorHex: BUZZSHOCK_PARAMS.colorHex,
            knockback: 1.4
        });
    }
}
