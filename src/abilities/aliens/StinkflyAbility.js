/**
 * FILE: src/abilities/aliens/StinkflyAbility.js
 * SCOPO: Sputa un proiettile a ricerca 3D (include altezza Y) su Destro/F da 250 danni che
 *        immobilizza i nemici colpiti, e crea una pool di veleno verde su SHIFT bloccando
 *        il tasto sinistro durante l'abilità.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const STINKFLY_PARAMS = {
    spitDmg: 250,
    spitSpeed: 0.45,
    spitRadius: 1.4,
    autoAimRange: 24.0,
    rootFrames: 180,
    colorHex: 0x9acd32,
    poisonZoneRadius: 4.2,
    poisonZoneDuration: 260,
    poisonZoneTickRate: 22,
    poisonZoneDmg: 300,
    poisonColorHex: 0x27ae60,
    shiftActiveFrames: 45
};

export class StinkflyAbility extends BaseAlienAbility {
    constructor(game) {
        super(game);
        this._shiftLockTimer = 0;
    }

    onSecondary(player) {
        const origin = player.activeMesh.position.clone();
        origin.y += 1.1;

        // Ricerca tridimensionale del nemico più vicino (distanza 3D completa)
        let targetEnemy = null;
        let bestDist = STINKFLY_PARAMS.autoAimRange;
        for (const enemy of this.game.enemies) {
            if (!enemy || !enemy.mesh) continue;
            const d = origin.distanceTo(enemy.mesh.position);
            if (d < bestDist) {
                bestDist = d;
                targetEnemy = enemy;
            }
        }

        // Direzione 3D completa (X, Y, Z) verso il bersaglio
        const dir = targetEnemy
            ? new THREE.Vector3().subVectors(targetEnemy.mesh.position, origin).normalize()
            : player.getForwardVector().clone().normalize();

        this.game.spawnProjectile({
            pos: origin,
            dir,
            speed: STINKFLY_PARAMS.spitSpeed,
            life: 95,
            dmg: STINKFLY_PARAMS.spitDmg,
            hitRadius: STINKFLY_PARAMS.spitRadius,
            colorHex: STINKFLY_PARAMS.colorHex,
            target: targetEnemy,
            homing3D: true,
            onHit: (enemy) => {
                enemy.stunTimer = STINKFLY_PARAMS.rootFrames;
                enemy.rootTimer = STINKFLY_PARAMS.rootFrames;
                enemy.isRooted = true;
            }
        });
    }

    // Pool di danno verde fatta di veleno su SHIFT
    onShiftPress(player) {
        player.disablePrimaryDuringShift = true;
        this._shiftLockTimer = STINKFLY_PARAMS.shiftActiveFrames;

        SkillPool.spawnZone(this.game, player, {
            forwardOffset: 3.5,
            radius: STINKFLY_PARAMS.poisonZoneRadius,
            duration: STINKFLY_PARAMS.poisonZoneDuration,
            tickRate: STINKFLY_PARAMS.poisonZoneTickRate,
            dmg: STINKFLY_PARAMS.poisonZoneDmg,
            knockback: 0.2,
            colorHex: STINKFLY_PARAMS.poisonColorHex,
            withCrystals: false
        });
    }

    onUpdate(player) {
        if (this._shiftLockTimer > 0) {
            this._shiftLockTimer--;
            if (this._shiftLockTimer <= 0) {
                player.disablePrimaryDuringShift = false;
            }
        }
    }

    onRevert(player) {
        this._shiftLockTimer = 0;
        player.disablePrimaryDuringShift = false;
    }
}