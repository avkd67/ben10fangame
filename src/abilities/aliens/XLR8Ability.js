/**
 * FILE: src/abilities/aliens/XLR8Ability.js
 * SCOPO: Mantiene il tasto destro ad area invariato; su SHIFT crea una pool di 2s che colpisce
 *        rapidamente un nemico alla volta (250 dmg) teletrasportando XLR8 su ciascuno
 *        senza spostare il centro della zona e bloccando il tasto sinistro durante l'abilità.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const XLR8_PARAMS = {
    poolRadius: 7.5,
    poolDuration: 120,      // 2 secondi a 60 FPS
    hitInterval: 7,         // Colpisce velocemente uno alla volta
    hitDmg: 250,
    knockback: 1.2,
    colorHex: 0x00a8ff
};

export class XLR8Ability extends BaseAlienAbility {
    getEnemySpeedMultiplier() {
        return 0.22;
    }

    // Mossa con tasto destro / F che danneggia tutti i nemici ad area (intatta)
    onSecondary(player) {
        SkillPool.shockwave(this.game, player, {
            dmg: player.activeAlien.secondaryDmg || 1000,
            radius: player.activeAlien.secondaryRange || 5.5,
            colorHex: 0x00a8ff,
            knockback: 2.0
        });
    }

    onShiftPress(player) {
        if (this._poolState && this._poolState.active) return;

        const center = player.activeMesh.position.clone();
        center.y = 0;

        player.disablePrimaryDuringShift = true;

        this._poolState = {
            active: true,
            center,
            timer: XLR8_PARAMS.poolDuration,
            tickCounter: XLR8_PARAMS.hitInterval, // Colpisce subito al primo tick
            recentTargets: new Set()
        };

        if (this.game.vfx && typeof this.game.vfx.showSpinRing === 'function') {
            this.game.vfx.showSpinRing(center, XLR8_PARAMS.poolRadius, XLR8_PARAMS.colorHex, XLR8_PARAMS.poolDuration);
        }
    }

    onUpdate(player) {
        const state = this._poolState;
        if (!state || !state.active) return;

        state.timer--;
        if (state.timer <= 0) {
            this._endShiftPool(player);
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
            const distSq = dx * dx + dz * dz;
            if (distSq <= XLR8_PARAMS.poolRadius * XLR8_PARAMS.poolRadius) {
                candidates.push({ enemy, index: i });
            }
        }

        if (candidates.length === 0) return;

        // Preferisce nemici non colpiti nell'ultimo giro per distribuire i colpi
        let chosen = candidates.find(c => !state.recentTargets.has(c.enemy));
        if (!chosen) {
            state.recentTargets.clear();
            chosen = candidates[0];
        }
        state.recentTargets.add(chosen.enemy);

        const fromPos = player.activeMesh.position.clone();
        const targetPos = chosen.enemy.mesh.position.clone();

        // Teletrasporta XLR8 sul nemico colpito senza modificare state.center
        player.activeMesh.position.x = targetPos.x;
        player.activeMesh.position.z = targetPos.z;

        if (this.game.vfx && typeof this.game.vfx.spawnLightningBolt === 'function') {
            this.game.vfx.spawnLightningBolt(fromPos, targetPos, XLR8_PARAMS.colorHex);
        }

        this.game.damageEnemy(chosen.index, XLR8_PARAMS.hitDmg, XLR8_PARAMS.knockback, targetPos);
    }

    onRevert(player) {
        this._endShiftPool(player);
    }

    _endShiftPool(player) {
        this._poolState = null;
        player.disablePrimaryDuringShift = false;
    }
}