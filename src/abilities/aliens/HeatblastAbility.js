/**
 * FILE: src/abilities/aliens/HeatblastAbility.js
 * SCOPO: Gestisce il moveset di Heatblast (getto continuo di fiamme tenendo premuto F
 * ed esplosione solare ad area su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

// Parametri personalizzabili di Heatblast
const HEATBLAST_PARAMS = {
    coneRange: 6.8,               // Ampiezza d'area (lunghezza del cono di fiamme)
    coneAngle: Math.PI / 4,       // Ampiezza d'area (apertura angolare del cono)
    coneTickInterval: 15,         // Velocità di tick del fuoco continuo (frame tra un danno e l'altro)
    coneKnockback: 0.9,           // Spinta delle fiamme
    novaRadius: 4.8,              // Ampiezza d'area (raggio dell'esplosione solare su SHIFT)
    novaCastDelay: 8,             // Tempo d'attesa prima dell'attacco (frame di caricamento)
    novaKnockback: 2.6,           // Spinta dell'esplosione solare
    colorHex: 0xff5722            // Colore visivo delle fiamme
};

export class HeatblastAbility extends BaseAlienAbility {
    constructor(game) {
        super(game);
        this.coneTick = 0;
    }

    onTransform(player) {
        super.onTransform(player);
        this.coneTick = 0;
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);
        if (input && input.secondaryHeld) {
            this.game.vfx.showCone(player.activeMesh.position, player.activeMesh.rotation.y, HEATBLAST_PARAMS.colorHex, 6);
            this.coneTick++;
            if (this.coneTick >= HEATBLAST_PARAMS.coneTickInterval) {
                this.coneTick = 0;
                const tickDmg = Math.round((player.activeAlien.secondaryDmg || 1000) / 3);
                SkillPool.emitCone(this.game, player, {
                    dmg: tickDmg,
                    range: HEATBLAST_PARAMS.coneRange,
                    angle: HEATBLAST_PARAMS.coneAngle,
                    colorHex: HEATBLAST_PARAMS.colorHex,
                    knockback: HEATBLAST_PARAMS.coneKnockback,
                    duration: 6
                });
            }
        } else {
            this.coneTick = 0;
        }
    }

    onSecondary(player) {
        const secDmg = Math.round((player.activeAlien.secondaryDmg || 1000) / 3);
        SkillPool.emitCone(this.game, player, {
            dmg: secDmg,
            range: HEATBLAST_PARAMS.coneRange,
            angle: HEATBLAST_PARAMS.coneAngle,
            colorHex: HEATBLAST_PARAMS.colorHex,
            knockback: 1.4,
            duration: 12
        });
    }

    onShiftPress(player) {
        const shiftDmg = player.activeAlien.shiftDmg || 1000;
        this.scheduleCast(HEATBLAST_PARAMS.novaCastDelay, () => {
            SkillPool.shockwave(this.game, player, {
                dmg: shiftDmg,
                radius: HEATBLAST_PARAMS.novaRadius,
                colorHex: HEATBLAST_PARAMS.colorHex,
                knockback: HEATBLAST_PARAMS.novaKnockback
            });
        });
    }
}
