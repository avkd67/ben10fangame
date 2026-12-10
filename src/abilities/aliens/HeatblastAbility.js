/**
 * FILE: src/abilities/aliens/HeatblastAbility.js
 * SCOPO: Gestisce il moveset di Heatblast (getto continuo di fiamme tenendo premuto F
 * ed esplosione solare ad area su SHIFT).
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const HEATBLAST_ABILITIES = {
    primary:   { name: 'Eat dust',      cooldown: 0.35 },
    secondary: { name: 'Flamethrower',   cooldown: 5.0  },
    shift:     { name: 'Lava Field',    cooldown: 8.0  }
};

// Parametri personalizzabili di Heatblast
const HEATBLAST_PARAMS = {
    coneRange: 6.8,               // Ampiezza d'area (lunghezza del cono di fiamme)
    coneAngle: Math.PI / 4,       // Ampiezza d'area (apertura angolare del cono)
    coneMaxFrames: 180,           // 3 secondi a 60 FPS
    coneTickInterval: 15,         // Danno ogni 0.25s (12 colpi totali nei 3s)
    coneKnockback: 0.8,
    zoneRadius: 4.8,
    zoneDuration: 300,            // 5 secondi a 60 FPS
    zoneTickRate: 20,
    zoneDmg: 350,
    colorHex: 0xff5722
};

export class HeatblastAbility extends BaseAlienAbility {
    constructor(game) {
        super(game);
        this.coneTick = 0;
        this.flameFramesLeft = 0;
    }

    onTransform(player) {
        super.onTransform(player);
        this.coneTick = 0;
        this.flameFramesLeft = 0;
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);

        if (this.activeSlots.secondary) {
            if (input && input.secondaryHeld && this.flameFramesLeft > 0) {
                this.flameFramesLeft--;
                this.game.vfx.showCone(
                    player.activeMesh.position,
                    player.activeMesh.rotation.y,
                    HEATBLAST_PARAMS.colorHex,
                    6
                );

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

                if (this.flameFramesLeft <= 0) {
                    this._stopFlamethrower();
                }
            } else {
                this._stopFlamethrower();
            }
        }
    }

    onSecondary(player) {
        // Avvia il getto continuo da max 3 secondi e segna lo slot come ACTIVE
        this.flameFramesLeft = HEATBLAST_PARAMS.coneMaxFrames;
        this.coneTick = HEATBLAST_PARAMS.coneTickInterval; // Colpisce subito al primo frame
        this.setSlotActive('secondary', true);
    }

    _stopFlamethrower() {
        if (!this.activeSlots.secondary) return;
        this.flameFramesLeft = 0;
        this.coneTick = 0;
        // Il cooldown parte SOLO ora che i 3 secondi sono finiti (o il tasto è stato rilasciato)
        this.startCooldown('secondary');
    }

    onShiftPress(player) {
        // Area di fuoco centrata su Heatblast (forwardOffset: 0) che dura 5 secondi
        SkillPool.spawnZone(this.game, player, {
            forwardOffset: 0,
            radius: HEATBLAST_PARAMS.zoneRadius,
            duration: HEATBLAST_PARAMS.zoneDuration,
            tickRate: HEATBLAST_PARAMS.zoneTickRate,
            dmg: HEATBLAST_PARAMS.zoneDmg,
            knockback: 0.25,
            colorHex: HEATBLAST_PARAMS.colorHex,
            withCrystals: false
        });
    }

    onRevert(player) {
        super.onRevert(player);
        this.flameFramesLeft = 0;
        this.coneTick = 0;
    }
}
