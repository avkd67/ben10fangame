/**
 * FILE: src/abilities/aliens/FourArmsAbility.js
 * SCOPO: Lancia un masso (boulder) con tasto destro / F.
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const FOUR_ARMS_ABILITIES = {
    primary:   { name: 'Quad Punch',   cooldown: 0.45 },
    secondary: { name: 'Boulder Toss', cooldown: 3.5  },
    shift:     { name: 'Meteor Leap',  cooldown: 6.5  }
};

const FOUR_ARMS_PARAMS = {
    boulderSpeed: 0.36,
    boulderRadius: 1.5,
    jumpVelocity: 0.56,
    slamRadius: 6.2,
    baseSlamDamage: 2200,
    momentumBonusScale: 2400,
    slamKnockback: 3.4,
    colorHex: 0xc0392b
};
export class FourArmsAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, FOUR_ARMS_ABILITIES);
        this.isLeaping = false;
        this.peakHeight = 0;
        this.maxFallSpeed = 0;
    }

    onTransform(player) {
        super.onTransform(player);
        this.isLeaping = false;
        this.peakHeight = 0;
        this.maxFallSpeed = 0;
    }

    onSecondary(player) {
        SkillPool.shootProjectile(this.game, player, {
            dmg: player.activeAlien.secondaryDmg || 1200,
            speed: FOUR_ARMS_PARAMS.boulderSpeed,
            life: 95,
            hitRadius: FOUR_ARMS_PARAMS.boulderRadius,
            colorHex: FOUR_ARMS_PARAMS.colorHex,
            isBoulder: true,
            spawnHeight: 1.2
        });
    }

    onShiftPress(player) {
        if (this.isLeaping) return;
        this.isLeaping = true;
        this.peakHeight = player.position.y;
        this.maxFallSpeed = 0;

        // Spinta verso l'alto
        player.velocityY = FOUR_ARMS_PARAMS.jumpVelocity;
        player.isGrounded = false;
        this.setSlotActive('shift', true);
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);

        if (!this.isLeaping) return;

        // Traccia quota massima e velocità massima di discesa (momentum)
        if (player.position.y > this.peakHeight) {
            this.peakHeight = player.position.y;
        }
        if (player.velocityY < 0) {
            this.maxFallSpeed = Math.max(this.maxFallSpeed, Math.abs(player.velocityY));
        }

        // Quando tocca terra dopo aver raggiunto quota, scatena l'impatto istantaneo!
        if (player.isGrounded && this.peakHeight > 0.5) {
            const momentumFactor = Math.min(1.5, (this.maxFallSpeed / 0.55) * 0.7 + (this.peakHeight / 10) * 0.3);
            const baseDmg = player.activeAlien.shiftDmg || FOUR_ARMS_PARAMS.baseSlamDamage;
            const totalDmg = Math.round(baseDmg + FOUR_ARMS_PARAMS.momentumBonusScale * momentumFactor);

            // Area di danno istantanea che scompare subito (durata breve 10 frame)
            const origin = player.activeMesh.position;
            this.game.vfx.showSpinRing(origin, FOUR_ARMS_PARAMS.slamRadius, FOUR_ARMS_PARAMS.colorHex, 10);
            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                if (origin.distanceTo(this.game.enemies[i].mesh.position) <= FOUR_ARMS_PARAMS.slamRadius) {
                    this.game.damageEnemy(i, totalDmg, FOUR_ARMS_PARAMS.slamKnockback, origin);
                }
            }

            this.isLeaping = false;
            this.peakHeight = 0;
            this.maxFallSpeed = 0;
            this.startCooldown('shift');
        }
    }

    onRevert(player) {
        super.onRevert(player);
        this.isLeaping = false;
        this.peakHeight = 0;
        this.maxFallSpeed = 0;
    }
}