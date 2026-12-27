/**
 * FILE: src/abilities/BaseAlienAbility.js
 * SCOPO: Classe base comune a tutti gli eroi. Gestisce i cast ritardati,
 *        i cooldown in secondi per Primary (LMB/E), Secondary (RMB/F) e Special (SHIFT)
 *        e i rispettivi nomi visualizzati nell'HUD in basso a destra.
 */
import * as THREE from 'three';

const DEFAULT_ABILITIES = {
    primary:   { name: 'Punch',   cooldown: 0.45 },
    secondary: { name: 'Special', cooldown: 3.0  },
    shift:     { name: 'Dash',    cooldown: 5.0  }
};

export class BaseAlienAbility {
    /**
     * @param {Game} game
     * @param {Object} [abilityMeta] - Configurazione { primary, secondary, shift } con { name, cooldown } in secondi.
     */
    constructor(game, abilityMeta = {}) {
        this.game = game;
        this._pendingCasts = [];

        this.abilityMeta = {
            primary:   { ...DEFAULT_ABILITIES.primary,   ...(abilityMeta.primary   || {}) },
            secondary: { ...DEFAULT_ABILITIES.secondary, ...(abilityMeta.secondary || {}) },
            shift:     { ...DEFAULT_ABILITIES.shift,     ...(abilityMeta.shift     || {}) }
        };

        // Timer correnti in secondi (0 = pronta)
        this.cdRemaining = { primary: 0, secondary: 0, shift: 0 };
        // Durata massima dell'ultimo cooldown avviato (per calcolare la barra % nella UI)
        this.cdMax = {
            primary: this.abilityMeta.primary.cooldown,
            secondary: this.abilityMeta.secondary.cooldown,
            shift: this.abilityMeta.shift.cooldown
        };
        // Flag per abilità tenute premute (es. Ghostfreak / Cannonbolt su SHIFT)
        this.activeSlots = { primary: false, secondary: false, shift: false };
    }

    /**
     * Permette di aggiornare dinamicamente nomi o cooldown nel costruttore delle sottoclassi.
     */
    configureAbilities(abilityMeta = {}) {
        for (const slot of ['primary', 'secondary', 'shift']) {
            if (abilityMeta[slot]) {
                this.abilityMeta[slot] = { ...this.abilityMeta[slot], ...abilityMeta[slot] };
                this.cdMax[slot] = this.abilityMeta[slot].cooldown;
            }
        }
    }

    /**
     * Verifica se uno slot ('primary' | 'secondary' | 'shift') è pronto all'uso.
     */
    canUse(slot) {
        const meta = this.abilityMeta[slot];
        if (!meta || meta.enabled === false || meta.hasShift === false) {return false;}
        return (this.cdRemaining[slot] || 0) <= 0 && !this.activeSlots[slot];
    }

    /**
     * Avvia il cooldown di uno slot (in secondi). Applica eventuale riduzione cooldown globale.
     */
    startCooldown(slot, customSeconds = null) {
        const baseCd = customSeconds !== null ? customSeconds : (this.abilityMeta[slot]?.cooldown ?? 0);
        const mult = this.game.abilityCooldownMultiplier || 1.0; // Utile poi per i Powerup!
        const finalCd = Math.max(0, baseCd * mult);

        this.activeSlots[slot] = false;
        this.cdMax[slot] = finalCd;
        this.cdRemaining[slot] = finalCd;
    }

    /**
     * Segna una mossa come "attiva/in corso" (es. Ghostfreak intangibile prima del rilascio).
     */
    setSlotActive(slot, isActive) {
        this.activeSlots[slot] = isActive;
    }

    /**
     * Azzera tutti i cooldown (es. alla trasformazione).
     */
    resetCooldowns() {
        this.cdRemaining = { primary: 0, secondary: 0, shift: 0 };
        this.activeSlots = { primary: false, secondary: false, shift: false };
    }

    /**
     * Restituisce lo stato attuale dei 3 tasti per l'HUD in basso a destra.
     */
    getCooldownState(isBen = false) {
        const result = {};
        for (const slot of ['primary', 'secondary', 'shift']) {
            const meta = this.abilityMeta[slot];
            const rem = this.cdRemaining[slot] || 0;
            const max = this.cdMax[slot] || meta.cooldown || 0.01;
            const hasShift = meta.hasShift !== false;
            const enabled = meta.enabled !== false;
            const available = (!isBen || slot === 'primary') && enabled;

            result[slot] = {
                name: available ? meta.name : '—',
                available,
                enabled,
                hasShift,
                active: !!this.activeSlots[slot],
                remainingSec: rem,
                maxSec: max,
                ratio: rem > 0 ? Math.min(1, rem / max) : 0
            };
        }
        return result;
    }

    scheduleCast(delayFrames, callback) {
        if (!delayFrames || delayFrames <= 0) {
            callback();
            return;
        }
        this._pendingCasts.push({ frames: delayFrames, callback });
    }

    onTransform(player) {
        this._pendingCasts = [];
        this.resetCooldowns();
    }

    onRevert(player) {
        this._pendingCasts = [];
        this.resetCooldowns();
    }

    onUpdate(player, input) {
        // Scala i timer dei cooldown (1/60s per frame)
        const dt = 1 / 60;
        for (const slot of ['primary', 'secondary', 'shift']) {
            if (this.cdRemaining[slot] > 0) {
                this.cdRemaining[slot] = Math.max(0, this.cdRemaining[slot] - dt);
            }
        }

        // Esegue i cast ritardati programmati
        if (this._pendingCasts.length > 0) {
            for (let i = this._pendingCasts.length - 1; i >= 0; i--) {
                this._pendingCasts[i].frames--;
                if (this._pendingCasts[i].frames <= 0) {
                    const fn = this._pendingCasts[i].callback;
                    this._pendingCasts.splice(i, 1);
                    fn();
                }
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

    /**
     * Genera automaticamente la stringa descrittiva delle mosse partendo da abilityMeta
     * (es. "LMB: Flame Jab | RMB: Flamethrower (5s) | SHIFT: Magma Field (8s)").
     */
    getSummaryText() {
        const p = this.abilityMeta.primary;
        const s = this.abilityMeta.secondary;
        const sh = this.abilityMeta.shift;

        const parts = [`LMB: ${p.name}`];
        if (s && s.name && s.name !== '—') {
            parts.push(`RMB: ${s.name}${s.cooldown > 0 ? ` (${s.cooldown}s)` : ''}`);
        }
        if (sh && sh.hasShift !== false && sh.name && sh.name !== '—') {
            parts.push(`SHIFT: ${sh.name}${sh.cooldown > 0 ? ` (${sh.cooldown}s)` : ''}`);
        }
        return parts.join(' | ');
    }

    onSecondary(player) {}
    onSecondaryHoldTick(player) {}
    onShiftPress(player) {}
    onShiftRelease(player) {}
}