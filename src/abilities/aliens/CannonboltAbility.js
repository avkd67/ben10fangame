/**
 * FILE: src/abilities/aliens/CannonboltAbility.js
 * SCOPO: Gestisce Cannonbolt come sfera da demolizione basata sul momentum:
 *        - In piedi cammina normalmente (LMB e RMB disattivati).
 *        - SHIFT (tenuto premuto): passa alla visuale fissa dall'alto che inquadra tutta la mappa,
 *          si chiude a sfera con 80% riduzione danni, accelera esponenzialmente e rimbalza sui muri.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

const CANNONBOLT_ABILITIES = {
    primary:   { name: '—',          cooldown: 0,   enabled: false },
    secondary: { name: '—',          cooldown: 0,   enabled: false },
    shift:     { name: 'Road Roller', cooldown: 0.40 }
};

const CANNONBOLT_PARAMS = {
    minRollSpeed: 0.025,       // Velocità iniziale molto bassa (prende i giri)
    baseMaxSpeed: 0.44,        // CAP di velocità prima dei rimbalzi
    absoluteMaxSpeed: 0.72,    // CAP massimo assoluto dopo più rimbalzi sui muri
    expAccelRate: 0.020,       // Crescita esponenziale per frame
    turnSteerRate: 0.085,      // Sterzata reattiva verso il cursore
    wallSlowdownFactor: 0.65,  // Rallentamento elastico istantaneo all'impatto col muro
    wallBounceGain: 0.09,      // Bonus al CAP dopo ogni rimbalzo sul muro
    damageReduction: 0.80,     // 80% di riduzione danni mentre è chiuso a sfera
    minImpactDamage: 300,
    maxImpactDamage: 4500,
    hitRadius: 1.85,
    perEnemyHitFrames: 18,
    colorHex: 0xf1c40f
};

export class CannonboltAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, CANNONBOLT_ABILITIES);
        this.isHoldingShift = false;
        this.currentSpeed = 0;
        this.bounceBonus = 0;
        this.rollDir = new THREE.Vector3(0, 0, 1);
        this.squashTimer = 0;
        this.squashAxis = 'x';
        this.enemyHitTimers = new Map();
    }

    onTransform(player) {
        super.onTransform(player);
        this._resetRollPhysics(player);
    }

    onShiftPress(player) {
        if (player.isRolling) return;

        if (!player.rollMesh) {
            const mat = new THREE.MeshStandardMaterial({
                color: 0xf1c40f
            });
            player.rollMesh = new THREE.Mesh(player.sphereGeo, mat);
            player.rollMesh.position.y = 0.95;
            player.rollMesh.castShadow = true;
        }

        this.isHoldingShift = true;
        player.isRolling = true;
        player.disablePrimaryDuringShift = true;
        player.damageReduction = CANNONBOLT_PARAMS.damageReduction;
        this.game.topDownFixedCamera = true;

        if (player.currentModelGroup) {
            player.currentModelGroup.visible = false;
        }
        player.rollMesh.scale.set(1, 1, 1);
        player.root.add(player.rollMesh);

        this.currentSpeed = CANNONBOLT_PARAMS.minRollSpeed;
        this.bounceBonus = 0;
        this.squashTimer = 0;
        this.enemyHitTimers.clear();
        this.rollDir.copy(player.getForwardVector());

        this.setSlotActive('shift', true);
    }

    onShiftRelease(player) {
        this.isHoldingShift = false;
        if (!player.isRolling) return;
        this._stopRolling(player, true);
    }

    _stopRolling(player, triggerCooldown) {
        this.isHoldingShift = false;
        this.game.topDownFixedCamera = false;
        player._cleanupRollState();
        player.disablePrimaryDuringShift = false;
        player.damageReduction = 0;
        this.currentSpeed = 0;
        this.bounceBonus = 0;
        this.squashTimer = 0;
        this.enemyHitTimers.clear();

        if (triggerCooldown) {
            this.startCooldown('shift');
        }
    }

    _resetRollPhysics(player) {
        this.isHoldingShift = false;
        this.game.topDownFixedCamera = false;
        if (player) {
            player._cleanupRollState();
            player.disablePrimaryDuringShift = false;
            player.damageReduction = 0;
        }
        this.currentSpeed = 0;
        this.bounceBonus = 0;
        this.squashTimer = 0;
        this.enemyHitTimers.clear();
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);

        if (!player.isRolling) return;

        if (!this.isHoldingShift) {
            this._stopRolling(player, true);
            return;
        }

        // 1. Crescita esponenziale della velocità fino al CAP corrente
        const currentCap = Math.min(
            CANNONBOLT_PARAMS.absoluteMaxSpeed,
            CANNONBOLT_PARAMS.baseMaxSpeed + this.bounceBonus
        );
        this.currentSpeed = Math.min(
            currentCap,
            this.currentSpeed * (1 + CANNONBOLT_PARAMS.expAccelRate)
        );

        // 2. Sterzata reattiva verso il cursore del mouse
        const speedRatio = THREE.MathUtils.clamp(this.currentSpeed / currentCap, 0, 1);
        const desiredDir = player.getForwardVector();
        const steerControl = CANNONBOLT_PARAMS.turnSteerRate * (1.15 - speedRatio * 0.50);
        this.rollDir.lerp(desiredDir, steerControl).normalize();
        player.activeMesh.rotation.y = Math.atan2(this.rollDir.x, this.rollDir.z);

        // 3. Spostamento e rimbalzo elastico sui confini dell'arena [-24, 24]
        const pos = player.activeMesh.position;
        pos.x += this.rollDir.x * this.currentSpeed;
        pos.z += this.rollDir.z * this.currentSpeed;

        const limit = 24;
        let bounced = false;

        if (pos.x >= limit) {
            pos.x = limit;
            this.rollDir.x = -Math.abs(this.rollDir.x);
            this.squashAxis = 'x';
            bounced = true;
        } else if (pos.x <= -limit) {
            pos.x = -limit;
            this.rollDir.x = Math.abs(this.rollDir.x);
            this.squashAxis = 'x';
            bounced = true;
        }

        if (pos.z >= limit) {
            pos.z = limit;
            this.rollDir.z = -Math.abs(this.rollDir.z);
            this.squashAxis = 'z';
            bounced = true;
        } else if (pos.z <= -limit) {
            pos.z = -limit;
            this.rollDir.z = Math.abs(this.rollDir.z);
            this.squashAxis = 'z';
            bounced = true;
        }

        if (bounced) {
            this.currentSpeed = Math.max(
                CANNONBOLT_PARAMS.minRollSpeed * 3.0,
                this.currentSpeed * CANNONBOLT_PARAMS.wallSlowdownFactor
            );
            this.bounceBonus += CANNONBOLT_PARAMS.wallBounceGain;
            this.squashTimer = 14;
            player.activeMesh.rotation.y = Math.atan2(this.rollDir.x, this.rollDir.z);
            this.game.vfx.showSemiRing(pos, player.activeMesh.rotation.y, 2.4, CANNONBOLT_PARAMS.colorHex);
        }

        // 4. Rotazione e schiacciamento elastico della sfera
        if (player.rollMesh) {
            player.rollMesh.rotation.x += this.currentSpeed * 0.95;

            if (this.squashTimer > 0) {
                this.squashTimer--;
                const wave = Math.sin((this.squashTimer / 14) * Math.PI);
                const compress = 1 - 0.34 * wave;
                const stretch = 1 + 0.22 * wave;
                if (this.squashAxis === 'x') {
                    player.rollMesh.scale.set(compress, stretch, stretch);
                } else {
                    player.rollMesh.scale.set(stretch, stretch, compress);
                }
            } else {
                player.rollMesh.scale.set(1, 1, 1);
            }
        }

        // 5. Danno proporzionale alla velocità raggiunta
        for (const [enemy, frames] of this.enemyHitTimers.entries()) {
            if (frames <= 1) {
                this.enemyHitTimers.delete(enemy);
            } else {
                this.enemyHitTimers.set(enemy, frames - 1);
            }
        }

        const normSpeed = THREE.MathUtils.clamp(
            (this.currentSpeed - CANNONBOLT_PARAMS.minRollSpeed) /
            (CANNONBOLT_PARAMS.absoluteMaxSpeed - CANNONBOLT_PARAMS.minRollSpeed),
            0,
            1
        );
        const momentumDmg = Math.round(
            CANNONBOLT_PARAMS.minImpactDamage +
            Math.pow(normSpeed, 1.5) * (CANNONBOLT_PARAMS.maxImpactDamage - CANNONBOLT_PARAMS.minImpactDamage)
        );
        const knockback = 1.4 + normSpeed * 3.0;

        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const enemy = this.game.enemies[i];
            if (!enemy || this.enemyHitTimers.has(enemy)) continue;

            if (pos.distanceTo(enemy.mesh.position) <= CANNONBOLT_PARAMS.hitRadius) {
                this.enemyHitTimers.set(enemy, CANNONBOLT_PARAMS.perEnemyHitFrames);
                this.game.damageEnemy(i, momentumDmg, knockback, pos);
                this.game.vfx.showSemiRing(enemy.mesh.position, player.activeMesh.rotation.y, 1.9, CANNONBOLT_PARAMS.colorHex);
            }
        }
    }

    onRevert(player) {
        super.onRevert(player);
        this._resetRollPhysics(player);
    }
}