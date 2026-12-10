/**
 * FILE: src/entities/Enemy.js
 * SCOPO: Classe base per tutti i nemici dell'arena. Gestisce punti vita, barra HP 3D a vista
 * sopra la testa, movimento verso il giocatore, comportamenti IA (melee o ranged) e knockback.
 */
import * as THREE from 'three';

export class Enemy {
    /**
     * Crea un nemico in una posizione iniziale usando la configurazione del suo archetipo.
     * @param {THREE.Scene} scene - Scena 3D.
     * @param {ModelFactory} modelFactory - Factory per costruire il modello 3D o il box.
     * @param {Object} config - Dati dell'archetipo da src/data/enemies.js.
     * @param {THREE.Vector3} spawnPos - Coordinate iniziali nell'arena.
     * @param {VFXFactory|null} vfx - Factory VFX per creare la barra vita sopra il nemico (omessa sui Boss).
     */
    constructor(scene, modelFactory, config, spawnPos, vfx = null) {
        this.scene = scene;
        // Configurazione statica dell'archetipo
        this.config = config;
        // Punti vita attuali
        this.hp = config.hp;
        // Punti vita massimi
        this.maxHp = config.hp;
        // Danno inflitto al giocatore per singolo attacco
        this.dmg = config.dmg || 250;
        // Velocità base di movimento
        this.speed = config.speed;
        // Punti assegnati al giocatore quando il nemico viene sconfitto
        this.scoreValue = config.score || 10;
        // Distingue i nemici comuni dai Boss
        this.isBoss = false;
        // Timer interno usato dai nemici 'ranged' per cadenzare gli spari
        this.aiTimer = Math.floor(Math.random() * 60);

        this.rootTimer = 0;

        // Gruppo 3D del nemico nella scena
        this.mesh = modelFactory.createCharacterGroup(config);
        this.mesh.position.copy(spawnPos);
        this.mesh.position.y = 0;
        this.scene.add(this.mesh);

        // Barra della vita 3D a vista sopra la testa (solo per nemici comuni; i Boss hanno la barra a schermo)
        this.hpBar = null;
        if (vfx) {
            const barWidth = Math.max(1.3, config.scale[0] * 1.15);
            this.hpBar = vfx.createWorldHealthBar(barWidth, 0.2, 0xe74c3c);
            this.hpBar.sprite.position.y = config.scale[1] + 0.55;
            this.mesh.add(this.hpBar.sprite);
        }
    }

    /**
     * Sottrae HP al nemico, aggiorna la barra vita 3D e lo spinge all'indietro rispetto al colpo.
     * @param {number} dmg - Danno subito.
     * @param {THREE.Vector3} sourcePos - Posizione dell'attaccante per calcolare il rinculo.
     * @param {number} knockback - Intensità della spinta.
     * @returns {boolean} True se gli HP sono scesi a 0 o meno (nemico sconfitto).
     */
    takeDamage(dmg, sourcePos, knockback) {
        this.hp = Math.max(0, this.hp - dmg);
        if (this.hpBar) {
            this.hpBar.update(this.hp, this.maxHp);
        }

        if (sourcePos && knockback > 0) {
            const pushDir = new THREE.Vector3().subVectors(this.mesh.position, sourcePos);
            pushDir.y = 0;
            if (pushDir.lengthSq() > 0.001) pushDir.normalize();
            this.mesh.position.addScaledVector(pushDir, knockback);
            this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x, -24, 24);
            this.mesh.position.z = THREE.MathUtils.clamp(this.mesh.position.z, -24, 24);
        }
        return this.hp <= 0;
    }

    /**
     * Aggiorna movimento e azioni IA del nemico ad ogni fotogramma.
     * @param {Game} game - Riferimento al gioco per leggere la posizione del player e sparare.
     * @param {number} speedMultiplier - Moltiplicatore velocità (es. 0.22 quando XLR8 è attivo).
     * @returns {number} Distanza orizzontale attuale dal giocatore.
     */
    update(game, speedMultiplier = 1.0) {
        if (this.rootTimer > 0) {
            this.rootTimer--;
            return Infinity; // Bloccato sul posto 
        }

        const targetPos = game.player.activeMesh.position;
        const toPlayer = new THREE.Vector3().subVectors(targetPos, this.mesh.position);
        toPlayer.y = 0;
        const dist = toPlayer.length();
        if (dist > 0.01) toPlayer.normalize();

        this.mesh.lookAt(targetPos.x, this.mesh.position.y, targetPos.z);

        if (this.config.aiType === 'ranged') {
            // Il tiratore avanza finché non raggiunge la distanza preferita, poi spara
            if (dist > this.config.preferredRange) {
                this.mesh.position.addScaledVector(toPlayer, this.speed * speedMultiplier);
            }
            this.aiTimer++;
            if (this.aiTimer >= this.config.fireCooldown) {
                this.aiTimer = 0;
                const shootPos = this.mesh.position.clone();
                shootPos.y += 0.9;
                game.spawnProjectile({
                    pos: shootPos,
                    dir: toPlayer,
                    speed: 0.22 * speedMultiplier,
                    life: 140,
                    dmg: this.dmg,
                    hitRadius: 0.9,
                    colorHex: 0xff3f34,
                    fromEnemy: true
                });
            }
        } else {
            // I nemici melee inseguono direttamente il giocatore
            this.mesh.position.addScaledVector(toPlayer, this.speed * speedMultiplier);
        }

        return dist;
    }

    applyRoot(frames) {
        this.rootTimer = Math.max(this.rootTimer || 0, frames);
    }

    /**
     * Rimuove la mesh del nemico dalla scena 3D.
     */
    destroy() {
        this.scene.remove(this.mesh);
    }
}