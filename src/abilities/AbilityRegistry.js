/**
 * FILE: src/abilities/AbilityRegistry.js
 * SCOPO: Registro centrale (Pattern Strategy) che collega l'ID di un alieno alla sua classe
 * di abilità personalizzata. Per aggiungere poteri speciali a un altro alieno basta importarlo
 * e registrarlo qui senza modificare Player.js.
 */
import { DittoAbility } from './aliens/DittoAbility.js';
import { UpgradeAbility } from './aliens/UpgradeAbility.js';
import { UpchuckAbility } from './aliens/UpchuckAbility.js';

export class AbilityRegistry {
    /**
     * Istanzia tutti gli handler delle abilità speciali e li mappa per ID alieno.
     * @param {Game} game - Riferimento all'istanza principale del gioco.
     */
    constructor(game) {
        // Mappa { alienId: AbilityInstance }
        this.handlers = {
            ditto: new DittoAbility(game),
            upgrade: new UpgradeAbility(game),
            upchuck: new UpchuckAbility(game)
        };
    }

    /**
     * Restituisce l'handler personalizzato dell'alieno, oppure null se usa solo poteri standard.
     * @param {string} alienId - ID univoco dell'alieno (es. 'ditto', 'four_arms').
     * @returns {Object|null} Istanza dell'abilità o null.
     */
    get(alienId) {
        return this.handlers[alienId] || null;
    }
}