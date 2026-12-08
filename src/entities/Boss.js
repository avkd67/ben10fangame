/**
 * FILE: src/entities/Boss.js
 * SCOPO: Estende la classe Enemy per creare i Boss di fine ondata. Non ha la barra sopra la testa
 * perché usa la barra gigante a schermo tramite EventBus, entra in fase "Enraged" sotto il 50% HP
 * e scatena attacchi speciali (AoE e raffica a ventaglio).
 */
import * as THREE from 'three';
import { Enemy } from './Enemy.js';

export class Boss extends Enemy {
    /**
     * Inizializza il Boss senza barra flottante (passa null per vfx) e notifica l'HUD a schermo.
     * @param {THREE.Scene} scene - Scena 3D.
     * @param {ModelFactory} modelFactory - Factory modelli 3D.
     * @param {Object} config - Dati del Boss da src/data/bosses.js.
     * @param {THREE.Vector3} spawnPos - Posizione iniziale nell'arena.
     * @param {EventBus} events - Bus eventi per aggiornare l'HUD del Boss.
     */
    constructor(scene, modelFactory, config, spawnPos, events) {
        super(scene, modelFactory, config, spawnPos, null);
        this.events = events;
        // Sovrascrive il flag della classe base per identificare il Boss
        this.isBoss = true;
        // True quando il Boss scende sotto metà vita ed entra in modalità furia
        this.enraged = false;
        // Contatore per gli attacchi speciali periodici
        this.attackTimer = 0;

        this.events.emit('boss:spawned', {
            name: this.config.name,
            hp: this.hp,
            maxHp: this.maxHp
        });
    }

    /**
     * Applica danno riducendo il knockback, attiva la fase Enraged al 50% HP e aggiorna l'HUD.
     * @param {number} dmg - Danno ricevuto.
     * @param {THREE.Vector3} sourcePos - Origine del colpo.
     * @param {number} knockback - Spinta (ridotta al 25% sui Boss).
     * @returns {boolean} True se il Boss è stato sconfitto.
     */
    takeDamage(dmg, sourcePos, knockback) {
        const dead = super.takeDamage(dmg, sourcePos, knockback * 0.25);

        if (!this.enraged && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
            this.enraged = true;
            this.speed = this.config.enragedSpeed;
            if (this.mesh.userData.isFallback && this.mesh.userData.visual.material) {
                this.mesh.userData.visual.material.color.setHex(this.config.enragedColor);
            }
        }

        this.events.emit('boss:hpChanged', {
            hp: Math.max(0, this.hp),
            maxHp: this.maxHp
        });

        if (dead) {
            this.events.emit('boss:defeated');
        }
        return dead;
    }

    /**
     * Aggiorna il movimento del Boss e scatena periodicamente i suoi attacchi speciali.
     * @param {Game} game - Istanza del gioco.
     * @param {number} speedMultiplier - Moltiplicatore rallentamento (es. XLR8).
     * @returns {number} Distanza dal giocatore.
     */
    update(game, speedMultiplier) {
        const dist = super.update(game, speedMultiplier);

        this.attackTimer++;
        const cd = this.enraged ? Math.floor(this.config.attackCooldown * 0.65) : this.config.attackCooldown;

        if (this.attackTimer >= cd) {
            this.attackTimer = 0;
            this._performBossAttack(game, dist, speedMultiplier);
        }

        return dist;
    }

    /**
     * Sceglie tra onda d'urto ad area (se il giocatore è vicino) o raffica a ventaglio di 3 colpi (se lontano).
     * @param {Game} game - Istanza del gioco.
     * @param {number} dist - Distanza attuale dal giocatore.
     * @param {number} speedMultiplier - Moltiplicatore velocità proiettili.
     */
    _performBossAttack(game, dist, speedMultiplier) {
        if (dist <= this.config.aoeRadius + 1.5) {
            game.vfx.showSpinRing(this.mesh.position, this.config.aoeRadius, 0xe74c3c, 22);
            game.spawnHazardZone({
                pos: new THREE.Vector3(this.mesh.position.x, 0.08, this.mesh.position.z),
                radius: this.config.aoeRadius,
                duration: 24,
                tickRate: 25,
                dmg: this.dmg,
                knockback: 2.0,
                colorHex: 0xe74c3c,
                damagesPlayer: true
            });
        } else {
            const baseDir = new THREE.Vector3().subVectors(game.player.activeMesh.position, this.mesh.position);
            baseDir.y = 0;
            baseDir.normalize();

            [-0.25, 0, 0.25].forEach((angleOffset) => {
                const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOffset);
                const shootPos = this.mesh.position.clone();
                shootPos.y += 1.4;
                game.spawnProjectile({
                    pos: shootPos,
                    dir: dir,
                    speed: 0.26 * speedMultiplier,
                    life: 140,
                    dmg: Math.round(this.dmg * 0.7),
                    hitRadius: 1.0,
                    colorHex: 0xff4757,
                    fromEnemy: true
                });
            });
        }
    }
}