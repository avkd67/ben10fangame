/**
 * FILE: src/abilities/aliens/CannonboltAbility.js
 * SCOPO: Cannonbolt non spara; tenendo premuto SHIFT si trasforma in sfera corazzata,
 *        danneggia i nemici travolti e disabilita il tasto sinistro mentre rotola.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

const CANNONBOLT_PARAMS = {
    rollScale: 1.25,
    rollHitRadius: 1.9,
    rollDamage: 350,
    hitCooldown: 24,
    knockback: 2.0,
    colorHex: 0xf1c40f
};

export class CannonboltAbility extends BaseAlienAbility {
    onSecondary(player) {}

    onShiftPress(player) {
        player.isRolling = true;
        player.disablePrimaryDuringShift = true;

        if (player.currentModelGroup) {
            player.currentModelGroup.visible = false;
        }
        if (!player.rollMesh) {
            player.rollMesh = new THREE.Mesh(
                player.sphereGeo,
                new THREE.MeshStandardMaterial({ color: CANNONBOLT_PARAMS.colorHex })
            );
            player.rollMesh.scale.setScalar(CANNONBOLT_PARAMS.rollScale);
            player.rollMesh.position.y = 1.15;
            player.rollMesh.castShadow = true;
        }
        player.root.add(player.rollMesh);
    }

    onShiftRelease(player) {
        player.disablePrimaryDuringShift = false;
        if (player.isRolling) {
            player._cleanupRollState();
        }
    }

    onRevert(player) {
        player.disablePrimaryDuringShift = false;
    }

    onUpdate(player) {
        if (!player.isRolling || player.rollHitCooldown > 0) return;

        const origin = player.activeMesh.position;
        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            if (origin.distanceTo(this.game.enemies[i].mesh.position) <= CANNONBOLT_PARAMS.rollHitRadius) {
                this.game.damageEnemy(
                    i,
                    player.activeAlien.rollDmg || CANNONBOLT_PARAMS.rollDamage,
                    CANNONBOLT_PARAMS.knockback,
                    origin
                );
                player.rollHitCooldown = CANNONBOLT_PARAMS.hitCooldown;
                break;
            }
        }
    }
}