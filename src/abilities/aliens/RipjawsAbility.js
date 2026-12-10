/**
 * FILE: src/abilities/aliens/RipjawsAbility.js
 * SCOPO: Gestisce il moveset di Ripjaws (getto d'acqua ad alta pressione su F
 * e scatto predatore su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const RIPJAWS_ABILITIES = {
    primary:   { name: 'Steel Jaws', cooldown: 0.35 },
    secondary: { name: 'Razor Bite', cooldown: 3.0  },
    shift:     { name: 'Aqua Lunge', cooldown: 4.5  }
};

// Parametri personalizzabili di Ripjaws

export class RipjawsAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, RIPJAWS_ABILITIES);
    }
    
    onSecondary(player) {}

    onShiftPress(player) {}
}
