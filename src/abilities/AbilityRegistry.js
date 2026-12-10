/**
 * FILE: src/abilities/AbilityRegistry.js
 * SCOPO: Registro centrale (Pattern Strategy) che collega l'ID di un alieno alla sua classe
 * di abilità personalizzata. Per aggiungere poteri speciali a un altro alieno basta importarlo
 * e registrarlo qui senza modificare Player.js.
 */
import { BaseAlienAbility } from './BaseAlienAbility.js';
import { HeatblastAbility } from './aliens/HeatblastAbility.js';
import { WildmuttAbility } from './aliens/WildmuttAbility.js';
import { DiamondheadAbility } from './aliens/DiamondheadAbility.js';
import { XLR8Ability } from './aliens/XLR8Ability.js';
import { GreyMatterAbility } from './aliens/GreyMatterAbility.js';
import { FourArmsAbility } from './aliens/FourArmsAbility.js';
import { StinkflyAbility } from './aliens/StinkflyAbility.js';
import { RipjawsAbility } from './aliens/RipjawsAbility.js';
import { UpgradeAbility } from './aliens/UpgradeAbility.js';
import { GhostfreakAbility } from './aliens/GhostfreakAbility.js';
import { CannonboltAbility } from './aliens/CannonboltAbility.js';
import { WildvineAbility } from './aliens/WildvineAbility.js';
import { UpchuckAbility } from './aliens/UpchuckAbility.js';
import { DittoAbility } from './aliens/DittoAbility.js';
import { SnareOhAbility } from './aliens/SnareOhAbility.js';
import { BlitzwolferAbility } from './aliens/BlitzwolferAbility.js';
import { FrankenstrikeAbility } from './aliens/FrankenstrikeAbility.js';
import { EyeGuyAbility } from './aliens/EyeGuyAbility.js';
import { WayBigAbility } from './aliens/WayBigAbility.js';
import { BuzzshockAbility } from './aliens/BuzzshockAbility.js';
export class AbilityRegistry {
    /**
     * Istanzia tutti gli handler delle abilità speciali e li mappa per ID alieno.
     * @param {Game} game - Riferimento all'istanza principale del gioco.
     */
    constructor(game) {
        this.defaultHandler = new BaseAlienAbility(game, {
            primary:   { name: 'Punch', cooldown: 0.45 },
            secondary: { name: '—',     cooldown: 0 },
            shift:     { name: '—',     cooldown: 0, hasShift: false }
        });

        this.handlers = {
            heatblast: new HeatblastAbility(game),
            wildmutt: new WildmuttAbility(game),
            diamondhead: new DiamondheadAbility(game),
            xlr8: new XLR8Ability(game),
            grey_matter: new GreyMatterAbility(game),
            four_arms: new FourArmsAbility(game),
            stinkfly: new StinkflyAbility(game),
            ripjaws: new RipjawsAbility(game),
            upgrade: new UpgradeAbility(game),
            ghostfreak: new GhostfreakAbility(game),
            cannonbolt: new CannonboltAbility(game),
            wildvine: new WildvineAbility(game),
            buzzshock: new BuzzshockAbility(game),
            blitzwolfer: new BlitzwolferAbility(game),
            snare_oh: new SnareOhAbility(game),
            upchuck: new UpchuckAbility(game),
            frankenstrike: new FrankenstrikeAbility(game),
            eye_guy: new EyeGuyAbility(game),
            way_big: new WayBigAbility(game),
            ditto: new DittoAbility(game)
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