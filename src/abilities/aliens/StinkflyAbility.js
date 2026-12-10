/**
 * FILE: src/abilities/aliens/StinkflyAbility.js
 * SCOPO: Gestisce le abilità di Stinkfly:
 *        - LMB / E: Tail Slash
 *        - RMB / F: Sticky Slime (aggancia automaticamente il nemico più vicino, fa pochissimo danno e lo blocca sul posto)
 *        - SHIFT: Acid Pool (pozza acida a terra)
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const STINKFLY_ABILITIES = {
    primary:   { name: 'Tail Slash',   cooldown: 0.35 },
    secondary: { name: 'Sticky Slime', cooldown: 4  },
    shift:     { name: 'Acid Pool',    cooldown: 6.5  }
};

const STINKFLY_PARAMS = {
    slimeDmg: 25,           // Danno minimo: serve a bloccare sul posto, non a uccidere
    slimeAutoAimRange: 26,  // Raggio di aggancio automatico sul nemico più vicino
    slimeSpeed: 1,
    slimeRadius: 1.35,
    slimeRootFrames: 180,   // 3 secondi immobilizzato sul posto a 60 FPS
    zoneRadius: 4.5,
    zoneDuration: 220,
    zoneTickRate: 22,
    zoneDmg: 350,
    colorHex: 0x8bc34a
};

export class StinkflyAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, STINKFLY_ABILITIES);
    }

    onSecondary(player) {
        const origin = player.activeMesh.position.clone();
        origin.y += 1.0;

        // Raccoglie sia i nemici comuni che l'eventuale Boss attivo
        const candidates = [...this.game.enemies];
        if (this.game.boss && this.game.boss.hp > 0) {
            candidates.push(this.game.boss);
        }

        let closestTarget = null;
        let bestDist = STINKFLY_PARAMS.slimeAutoAimRange;

        for (let i = 0; i < candidates.length; i++) {
            const target = candidates[i];
            if (!target || target.hp <= 0 || !target.mesh) continue;
            const targetCenter = target.mesh.position.clone();
            targetCenter.y += 0.9;
            const d = origin.distanceTo(targetCenter);
            if (d <= bestDist) {
                bestDist = d;
                closestTarget = targetCenter;
            }
        }

        let dir;
        if (closestTarget) {
            dir = new THREE.Vector3().subVectors(closestTarget, origin).normalize();
            player.activeMesh.rotation.y = Math.atan2(dir.x, dir.z);
        } else {
            // Fallback: mira esattamente al punto 3D del cursore sul terreno
            const aimWorld = this.game.sceneManager.getMouseWorldPoint(this.game.input.mouseNDC, 0.9);
            if (aimWorld) {
                dir = new THREE.Vector3().subVectors(aimWorld, origin).normalize();
            } else {
                const forward = player.getForwardVector();
                const groundTarget = origin.clone().addScaledVector(forward, 12.0);
                groundTarget.y = 0.9;
                dir = new THREE.Vector3().subVectors(groundTarget, origin).normalize();
            }
        }

        this.game.spawnProjectile({
            pos: origin,
            dir,
            speed: STINKFLY_PARAMS.slimeSpeed,
            life: 95,
            dmg: STINKFLY_PARAMS.slimeDmg,
            hitRadius: STINKFLY_PARAMS.slimeRadius,
            colorHex: STINKFLY_PARAMS.colorHex,
            rootFrames: STINKFLY_PARAMS.slimeRootFrames
        });
    }

    onShiftPress(player) {
        SkillPool.spawnZone(this.game, player, {
            forwardOffset: 3.5,
            radius: STINKFLY_PARAMS.zoneRadius,
            duration: STINKFLY_PARAMS.zoneDuration,
            tickRate: STINKFLY_PARAMS.zoneTickRate,
            dmg: STINKFLY_PARAMS.zoneDmg,
            knockback: 0.25,
            colorHex: STINKFLY_PARAMS.colorHex,
            withCrystals: false
        });
    }
}