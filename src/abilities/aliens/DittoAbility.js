/**
 * FILE: src/abilities/aliens/DittoAbility.js
 * SCOPO: Gestisce tutte le meccaniche uniche di Ditto: creazione di fino a 4 cloni sacrificando
 * energia dell'Omnitrix, movimento coordinato in formazione e replica sincronizzata degli attacchi
 * usando i parametri di danno configurati su Ditto.
 */
import * as THREE from 'three';

// Energia Omnitrix (in frame, 240 = 4 secondi) consumata per generare ogni clone
const DITTO_CLONE_COST = 240;
// Numero massimo di cloni attivi contemporaneamente
const MAX_DITTO_CLONES = 4;
// Posizioni relative attorno al giocatore in cui si dispongono i cloni
const CLONE_OFFSETS = [
    new THREE.Vector3(-2.0, 0, -1.2),
    new THREE.Vector3(2.0, 0, -1.2),
    new THREE.Vector3(-3.2, 0, 1.0),
    new THREE.Vector3(3.2, 0, 1.0)
];

export class DittoAbility {
    /**
     * Inizializza l'abilità di Ditto con la lista vuota dei cloni attivi.
     * @param {Game} game - Riferimento all'istanza principale del gioco.
     */
    constructor(game) {
        this.game = game;
        // Array di oggetti { mesh: THREE.Group, offset: THREE.Vector3 }
        this.clones = [];
    }

    /**
     * Alla pressione di SHIFT genera un nuovo clone se c'è energia sufficiente e spazio libero.
     * @param {Player} player - Istanza del giocatore.
     */
    onShiftPress(player) {
        if (this.clones.length >= MAX_DITTO_CLONES) return;
        if (player.alienTimer <= DITTO_CLONE_COST + 30) return;

        player.alienTimer -= DITTO_CLONE_COST;

        const cloneGroup = this.game.modelFactory.createCharacterGroup(player.activeAlien);
        const offset = CLONE_OFFSETS[this.clones.length];
        cloneGroup.position.copy(player.position).add(offset);
        cloneGroup.position.y = 0;
        this.game.scene.add(cloneGroup);

        this.clones.push({ mesh: cloneGroup, offset });
        this.game.vfx.spawnTemporaryRing(cloneGroup.position, 2.2, 0x2ecc71, false);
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
            this.game.vfx.spawnTemporaryRing(clone.mesh.position, range, 0x2ecc71, true, player.root.rotation.y);
            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const toEnemy = new THREE.Vector3().subVectors(this.game.enemies[i].mesh.position, clone.mesh.position);
                toEnemy.y = 0;
                const dist = toEnemy.length();
                if (dist <= range && (dist < 0.01 || forward.dot(toEnemy.normalize()) >= -0.1)) {
                    this.game.damageEnemy(i, damage, 1.3, clone.mesh.position);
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
            this.game.vfx.spawnTemporaryRing(clone.mesh.position, range, 0x2ecc71, false);
            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const dist = clone.mesh.position.distanceTo(this.game.enemies[i].mesh.position);
                if (dist <= range) {
                    this.game.damageEnemy(i, damage, 1.8, clone.mesh.position);
                }
            }
        });
    }

    /**
     * L'abilità secondaria (F) di Ditto attiva un'esplosione coordinata usando secondaryDmg (1000).
     * @param {Player} player - Istanza del giocatore.
     */
    onSecondary(player) {
        const range = player.activeAlien.spinRange || 3.6;
        const dmg = player.activeAlien.secondaryDmg || 1000;

        this.game.vfx.showSpinRing(player.position, range, 0x2ecc71, 18);
        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            if (player.position.distanceTo(this.game.enemies[i].mesh.position) <= range) {
                this.game.damageEnemy(i, dmg, 2.2, player.position);
            }
        }
        this.onHoldPrimary(player, dmg, range);
    }

    /**
     * Aggiorna la posizione e l'orientamento dei cloni affinché seguano fluidamente il giocatore e la sua mira.
     * @param {Player} player - Istanza del giocatore.
     */
    onUpdate(player) {
        if (this.clones.length === 0) return;
        this.clones.forEach(clone => {
            const rotatedOffset = clone.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), player.root.rotation.y);
            const targetPos = player.position.clone().add(rotatedOffset);
            targetPos.x = THREE.MathUtils.clamp(targetPos.x, -24, 24);
            targetPos.z = THREE.MathUtils.clamp(targetPos.z, -24, 24);
            clone.mesh.position.lerp(targetPos, 0.2);
            clone.mesh.rotation.y = player.root.rotation.y;
        });
    }

    /**
     * Rimuove tutti i cloni dalla scena quando Ditto torna Ben o cambia alieno.
     */
    onRevert() {
        this.clones.forEach(c => this.game.scene.remove(c.mesh));
        this.clones = [];
    }

    /**
     * Aggiorna la riga informativa sull'HUD con il numero attuale di cloni attivi.
     */
    updateStatus() {
        this.game.events.emit(
            'player:extraStatus',
            `Clones: ${this.clones.length} / ${MAX_DITTO_CLONES} (${this.clones.length + 1}x Attacks! SHIFT: Clone)`
        );
    }
}