/**
 * FILE: src/abilities/aliens/GhostfreakAbility.js
 * SCOPO: Gestisce il moveset di Ghostfreak: cono spettrale su F, intangibilità tenendo
 * premuto SHIFT e rilascio di un'esplosione spettrale ad area quando SHIFT viene rilasciato.
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';


const GHOSTFREAK_ABILITIES = {
    primary:   { name: 'Ghost Claw', cooldown: 0.40 },
    secondary: { name: 'Scare',    cooldown: 4.0  },
    shift:     { name: 'Intangibility', cooldown: 6.5  }
};

// Parametri personalizzabili di Ghostfreak
const GHOSTFREAK_PARAMS = {
    scareRange: 6.5,              // Ampiezza d'area (lunghezza del cono spettrale su F)
    scareAngle: Math.PI / 4,      // Ampiezza d'area (apertura angolare del cono)
    scareKnockback: 2.2,          // Spinta del cono spettrale
    phaseOpacity: 0.28,           // Trasparenza del modello durante lo Shift intangibile
    releaseRadius: 5.0,           // Ampiezza d'area (raggio del danno ad area al rilascio di SHIFT)
    releaseKnockback: 2.5,        // Spinta radiale al rilascio di SHIFT
    colorHex: 0x9b59b6            // Colore viola ectoplasmatico
};

export class GhostfreakAbility extends BaseAlienAbility {
    
    constructor(game) {
        super(game, GHOSTFREAK_ABILITIES);
    }
    
    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        SkillPool.emitCone(this.game, player, {
            dmg: secDmg,
            range: GHOSTFREAK_PARAMS.scareRange,
            angle: GHOSTFREAK_PARAMS.scareAngle,
            colorHex: 0x8e44ad,
            knockback: GHOSTFREAK_PARAMS.scareKnockback
        });
    }

    /**
     * Attiva l'intangibilità alla pressione di SHIFT: attraversa i nemici e diventa semitrasparente.
     */
    onShiftPress(player) {
        player.isIntangible = true;
        player._setModelOpacity(GHOSTFREAK_PARAMS.phaseOpacity);
    
        this.setSlotActive('shift', true);
    }

    /**
     * Al rilascio di SHIFT torna solido e scatena un danno ad area attorno a Ghostfreak.
     */
    onShiftRelease(player) {
        if (!player.isIntangible) return;
        this.releasePhase(player);
    }

    releasePhase(player) {
        player.isIntangible = false;
        player._setModelOpacity(1.0);
        // Ora parte il cooldown definito in GHOSTFREAK_ABILITIES.shift.cooldown
        this.startCooldown('shift');

        const shiftDmg = (player.activeAlien && player.activeAlien.shiftDmg) ? player.activeAlien.shiftDmg : 1000;
        SkillPool.shockwave(this.game, player, {
            dmg: shiftDmg,
            radius: GHOSTFREAK_PARAMS.releaseRadius,
            colorHex: GHOSTFREAK_PARAMS.colorHex,
            knockback: GHOSTFREAK_PARAMS.releaseKnockback
        });
    }

    onRevert(player) {
        super.onRevert(player);
        if (player) {
            player.isIntangible = false;
            player._setModelOpacity(1.0);
        }
    }
}
