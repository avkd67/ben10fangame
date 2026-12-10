/**
 * FILE: src/abilities/aliens/XLR8Ability.js
 * SCOPO: Mantiene il tasto destro ad area invariato; su SHIFT crea una pool di 2s che colpisce
 *        rapidamente un nemico alla volta (250 dmg) teletrasportando XLR8 su ciascuno
 *        senza spostare il centro della zona e bloccando il tasto sinistro durante l'abilità.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const XLR8_ABILITIES = {
    primary:   { name: 'Tail Slash',   cooldown: 0.25 },
    secondary: { name: 'Speed Flurry', cooldown: 7.5  },
    shift:     { name: 'Hyper Dash',   cooldown: 2.5  }
};

const XLR8_PARAMS = {
    poolRadius: 7.5,
    poolDuration: 120,      // 2 secondi a 60 FPS
    hitInterval: 7,         // Colpisce velocemente uno alla volta
    hitDmg: 250,
    knockback: 1.2,
    dashDistance: 7.5,
    dashDmg: 750,
    colorHex: 0x00a8ff
};

export class XLR8Ability extends BaseAlienAbility {
    getEnemySpeedMultiplier() {
        return 0.22;
    }

    // Ora Speed Flurry è su RMB / F e l'area resta fissa dove viene evocata!
    onSecondary(player) {
        if (this._poolState && this._poolState.active) return;

        // Salva una copia fissa delle coordinate di spawn della zona
        const fixedCenter = new THREE.Vector3(
            player.activeMesh.position.x,
            0.08,
            player.activeMesh.position.z
        );

        player.disablePrimaryDuringShift = true;
        this.setSlotActive('secondary', true);

        this._poolState = {
            active: true,
            center: fixedCenter,
            timer: XLR8_PARAMS.poolDuration,
            tickCounter: XLR8_PARAMS.hitInterval,
            recentTargets: new Set()
        };

        // Crea una zona visiva statica ancorata a fixedCenter (non legata al player!)
        this.game.spawnHazardZone({
            pos: fixedCenter.clone(),
            radius: XLR8_PARAMS.poolRadius,
            duration: XLR8_PARAMS.poolDuration,
            tickRate: 9999, // Il danno viene gestito dagli scatti di XLR8
            dmg: 0,
            knockback: 0,
            colorHex: XLR8_PARAMS.colorHex,
            withCrystals: false
        });
    }

    // Classico dash su SHIFT
    onShiftPress(player) {
        SkillPool.dash(this.game, player, {
            distance: XLR8_PARAMS.dashDistance,
            dmg: player.activeAlien.shiftDmg || XLR8_PARAMS.dashDmg,
            colorHex: XLR8_PARAMS.colorHex
        });
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);

        const state = this._poolState;
        if (!state || !state.active) return;

        state.timer--;
        if (state.timer <= 0) {
            this._endFlurry(player);
            return;
        }

        state.tickCounter++;
        if (state.tickCounter < XLR8_PARAMS.hitInterval) return;
        state.tickCounter = 0;

        const enemies = this.game.enemies || [];
        const candidates = [];

        for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (!enemy || !enemy.mesh) continue;
            const dx = enemy.mesh.position.x - state.center.x;
            const dz = enemy.mesh.position.z - state.center.z;
            if (dx * dx + dz * dz <= XLR8_PARAMS.poolRadius * XLR8_PARAMS.poolRadius) {
                candidates.push({ enemy, index: i });
            }
        }

        if (candidates.length === 0) return;

        let chosen = candidates.find(c => !state.recentTargets.has(c.enemy));
        if (!chosen) {
            state.recentTargets.clear();
            chosen = candidates[0];
        }
        state.recentTargets.add(chosen.enemy);

        const fromPos = player.activeMesh.position.clone();
        const targetPos = chosen.enemy.mesh.position.clone();

        // XLR8 si teletrasporta sul nemico, ma state.center resta immobile dov'è nato
        player.activeMesh.position.x = targetPos.x;
        player.activeMesh.position.z = targetPos.z;

        this.game.vfx.spawnLightningBolt(fromPos, targetPos, XLR8_PARAMS.colorHex);
        this.game.damageEnemy(chosen.index, XLR8_PARAMS.hitDmg, XLR8_PARAMS.knockback, targetPos);
    }

    onRevert(player) {
        super.onRevert(player);
        this._endFlurry(player);
    }

    _endFlurry(player) {
        if (this._poolState && this._poolState.active) {
            this.startCooldown('secondary');
        }
        this._poolState = null;
        player.disablePrimaryDuringShift = false;
    }
}