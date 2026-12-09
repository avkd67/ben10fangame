/**
 * FILE: src/abilities/BaseAlienAbility.js
 * SCOPO: Classe base comune a tutti gli eroi. Fornisce l'implementazione standard
 * per Primary (E), Hold-E (Spin), Secondary (F), Shift e modificatori passivi,
 * permettendo ai singoli XAbility.js di sovrascrivere solo ciò che li distingue.
 */
import * as THREE from 'three';

export class BaseAlienAbility {
    constructor(game) {
        this.game = game;
        this._pendingCasts = [];
    }

    /**
     * Programma l'esecuzione di un'azione dopo delayFrames frame (60 FPS).
     */
    scheduleCast(delayFrames, callback) {
        if (!delayFrames || delayFrames <= 0) {
            callback();
            return;
        }
        this._pendingCasts.push({ frames: delayFrames, callback });
    }

    onTransform(player) { this._pendingCasts = []; }
    onRevert(player) { this._pendingCasts = []; }
    onUpdate(player, input) {
        if (this._pendingCasts.length === 0) return;
        for (let i = this._pendingCasts.length - 1; i >= 0; i--) {
            this._pendingCasts[i].frames--;
            if (this._pendingCasts[i].frames <= 0) {
                const fn = this._pendingCasts[i].callback;
                this._pendingCasts.splice(i, 1);
                fn();
            }
        }
    }

    /**
     * Moltiplicatore velocità dei nemici quando questo eroe è attivo (es. XLR8 = 0.22).
     */
    getEnemySpeedMultiplier() {
        return 1.0;
    }

    /**
     * Primary standard a semicerchio frontale (usato da quasi tutti gli eroi,
     * personalizzato tramite i valori in aliens.js o sovrascrivibile).
     */
    onPrimary(player) {
        const cfg = player.activeAlien;
        const activeM = player.activeMesh;
        const range = cfg.primaryRange || 2.9;
        const color = cfg.primaryColor || 0xf1c40f;

        this.game.vfx.showSemiRing(activeM.position, activeM.rotation.y, range, color);

        const forward = player.getForwardVector();
        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const toEnemy = new THREE.Vector3().subVectors(this.game.enemies[i].mesh.position, activeM.position);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist <= range && (dist < 0.01 || forward.dot(toEnemy.normalize()) >= -0.1)) {
                this.game.damageEnemy(i, cfg.primaryDmg || 500, cfg.primaryKnockback || 1.6, activeM.position);
            }
        }
    }

    /**
     * Hold-E standard a 360°.
     */
    onHoldPrimary(player) {
        const cfg = player.activeAlien;
        const activeM = player.activeMesh;
        const range = cfg.spinRange || 4.0;
        const color = cfg.primaryColor || 0xf1c40f;

        if (cfg.spinAnim !== false) {
            player.spinVisualFrames = 18;
        }
        this.game.vfx.showSpinRing(activeM.position, range, color, 18);

        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            if (activeM.position.distanceTo(this.game.enemies[i].mesh.position) <= range) {
                this.game.damageEnemy(i, cfg.spinDmg || 500, cfg.spinKnockback || 2.2, activeM.position);
            }
        }
    }

    onSecondary(player) {}
    onSecondaryHoldTick(player) {}
    onShiftPress(player) {}
    onShiftRelease(player) {}
}