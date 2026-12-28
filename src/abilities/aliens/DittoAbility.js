/**
 * FILE: src/abilities/aliens/DittoAbility.js
 * SCOPO: Gestisce tutte le meccaniche uniche di Ditto: creazione di fino a 4 cloni sacrificando
 * energia dell'Omnitrix, movimento coordinato in formazione e replica sincronizzata degli attacchi
 * usando i parametri di danno configurati su Ditto.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

const DITTO_ABILITIES = {
    primary:   { name: 'Feel this', cooldown: 0.40 },
    secondary: { name: 'Divided We Stand',  cooldown: 4.50 },
    shift:     { name: 'Another Alien?',     cooldown: 0.60 }
};

const DITTO_PARAMS = {
    cloneCostFrames: 240,    // Energia Omnitrix (in frame, 240 = 4 secondi) consumata per generare ogni clone
    maxClones: 4,            // Numero massimo di cloni attivi contemporaneamente
    primaryKnockback: 1.3,
    spinKnockback: 1.8,
    burstKnockback: 2.2,
    lerpFactor: 0.2,
    colorHex: 0x2ecc71,
    cloneOffsets: [
        new THREE.Vector3(-2.0, 0, -1.2),
        new THREE.Vector3(2.0, 0, -1.2),
        new THREE.Vector3(-3.2, 0, 1.0),
        new THREE.Vector3(3.2, 0, 1.0)
    ]
};

export class DittoAbility extends BaseAlienAbility {
    /**
     * Inizializza l'abilità di Ditto con la lista vuota dei cloni attivi.
     * @param {Game} game - Riferimento all'istanza principale del gioco.
     */
    constructor(game) {
        super(game, DITTO_ABILITIES);
        // Array di oggetti { mesh: THREE.Group, offset: THREE.Vector3 }
        this.clones = [];
    }

    /**
     * Inizializza lo stato HUD dei cloni alla trasformazione in Ditto.
     * @param {Player} player - Istanza del giocatore.
     */
    onTransform(player) {
        super.onTransform(player);
        this.clones = [];
        this.updateStatus();
    }

    /**
     * Alla pressione di SHIFT genera un nuovo clone se c'è energia sufficiente e spazio libero.
     * @param {Player} player - Istanza del giocatore.
     */
    onShiftPress(player) {
        if (this.clones.length >= DITTO_PARAMS.maxClones) return;
        if (player.alienTimer <= DITTO_PARAMS.cloneCostFrames + 30) return;

        player.alienTimer -= DITTO_PARAMS.cloneCostFrames;

        const cloneGroup = this.game.modelFactory.createCharacterGroup(player.activeAlien);
        const offset = DITTO_PARAMS.cloneOffsets[this.clones.length];
        cloneGroup.position.copy(player.position).add(offset);
        cloneGroup.position.y = 0;
        this.game.scene.add(cloneGroup);

        this.clones.push({ mesh: cloneGroup, offset });
        this.game.vfx.spawnTemporaryRing(cloneGroup.position, 2.2, DITTO_PARAMS.colorHex, false);
        this.updateStatus();
    }

    /**
     * Fa eseguire a ogni clone l'attacco frontale a semicerchio nella direzione mirata dal giocatore.
     * @param {Player} player - Istanza del giocatore.
     * @param {number} damage - Danno dell'attacco primario.
     * @param {number} range - Raggio dell'attacco.
     * @param {THREE.Vector3} forward - Direzione frontale mirata col mouse.
     */
    onPrimary(player, damage, range, forward) {
        this.clones.forEach(clone => {
            this.game.vfx.spawnTemporaryRing(clone.mesh.position, range, DITTO_PARAMS.colorHex, true, player.root.rotation.y);
            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const toEnemy = new THREE.Vector3().subVectors(this.game.enemies[i].mesh.position, clone.mesh.position);
                toEnemy.y = 0;
                const dist = toEnemy.length();
                if (dist <= range && (dist < 0.01 || forward.dot(toEnemy.normalize()) >= -0.1)) {
                    this.game.damageEnemy(i, damage, DITTO_PARAMS.primaryKnockback, clone.mesh.position);
                }
            }
        });
    }

    /**
     * Fa eseguire a ogni clone l'attacco circolare a 360° (Hold E).
     * @param {Player} player - Istanza del giocatore.
     * @param {number} damage - Danno dello Spin.
     * @param {number} range - Raggio dello Spin.
     */
    onHoldPrimary(player, damage, range) {
        this.clones.forEach(clone => {
            this.game.vfx.spawnTemporaryRing(clone.mesh.position, range, DITTO_PARAMS.colorHex, false);
            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const dist = clone.mesh.position.distanceTo(this.game.enemies[i].mesh.position);
                if (dist <= range) {
                    this.game.damageEnemy(i, damage, DITTO_PARAMS.spinKnockback, clone.mesh.position);
                }
            }
        });
    }

    /**
     * L'abilità secondaria (RMB/F) di Ditto attiva un'esplosione coordinata usando secondaryDmg (1000).
     * @param {Player} player - Istanza del giocatore.
     */
    onSecondary(player) {
        const range = player.activeAlien.spinRange || 3.6;
        const dmg = player.activeAlien.secondaryDmg || 1000;

        this.game.vfx.showSpinRing(player.position, range, DITTO_PARAMS.colorHex, 18);
        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            if (player.position.distanceTo(this.game.enemies[i].mesh.position) <= range) {
                this.game.damageEnemy(i, dmg, DITTO_PARAMS.burstKnockback, player.position);
            }
        }
        this.onHoldPrimary(player, dmg, range);
    }

    /**
     * Aggiorna i timer cooldown e la posizione/orientamento dei cloni.
     * @param {Player} player - Istanza del giocatore.
     * @param {InputManager} input - Gestore input corrente.
     */
    onUpdate(player, input) {
        super.onUpdate(player, input);
        if (this.clones.length === 0) return;

        this.clones.forEach(clone => {
            const rotatedOffset = clone.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), player.root.rotation.y);
            const targetPos = player.position.clone().add(rotatedOffset);
            targetPos.x = THREE.MathUtils.clamp(targetPos.x, -24, 24);
            targetPos.z = THREE.MathUtils.clamp(targetPos.z, -24, 24);
            clone.mesh.position.lerp(targetPos, DITTO_PARAMS.lerpFactor);
            clone.mesh.rotation.y = player.root.rotation.y;
        });
    }

    /**
     * Rimuove tutti i cloni dalla scena quando Ditto torna Ben o cambia alieno.
     * @param {Player} player - Istanza del giocatore.
     */
    onRevert(player) {
        super.onRevert(player);
        this.clones.forEach(c => this.game.scene.remove(c.mesh));
        this.clones = [];
    }

    /**
     * Aggiorna la riga informativa sull'HUD e il box SHIFT con il numero attuale di cloni attivi.
     */
    updateStatus() {
        const count = this.clones.length;
        const max = DITTO_PARAMS.maxClones;

        this.configureAbilities({
            shift: { name: count >= max ? 'Max Clones (4/4)' : `Multiply (${count}/${max})` }
        });

        this.game.events.emit(
            'player:extraStatus',
            `Clones: ${count} / ${max} (${count + 1}x Attacks! SHIFT: Clone)`
        );
    }
}