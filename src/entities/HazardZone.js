/**
 * FILE: src/entities/HazardZone.js
 * SCOPO: Gestisce le aree circolari persistenti sul terreno che infliggono danni periodici (tick),
 * come il campo di cristalli di Diamondhead, la raffica di XLR8, lo sputo di Upchuck o l'AoE dei Boss.
 */
import * as THREE from 'three';

export class HazardZone {
    /**
     * Crea una zona ad area sul pavimento dell'arena.
     * @param {THREE.Scene} scene - Scena 3D.
     * @param {VFXFactory} vfx - Factory per generare eventuali cristalli aggiuntivi.
     * @param {Object} params - Configurazione dell'area (pos, radius, duration, tickRate, dmg, knockback, colorHex, withCrystals, damagesPlayer).
     */
    constructor(scene, vfx, { pos, radius, duration, tickRate, dmg, knockback, colorHex, withCrystals = false, damagesPlayer = false }) {
        this.scene = scene;
        // Centro dell'area sul pavimento
        this.pos = pos.clone();
        // Raggio di effetto della zona
        this.radius = radius;
        // Frame rimanenti prima che la zona svanisca
        this.life = duration;
        // Durata iniziale in frame (usata per calcolare la dissolvenza)
        this.maxLife = duration;
        // Intervallo in frame tra un'applicazione di danno e la successiva
        this.tickRate = tickRate;
        // Contatore interno per il prossimo tick di danno
        this.tickTimer = 0;
        // Danno inflitto ad ogni tick
        this.dmg = dmg;
        // Spinta applicata ai bersagli colpiti
        this.knockback = knockback;
        // Se True danneggia il giocatore (attacco Boss), altrimenti danneggia i nemici
        this.damagesPlayer = damagesPlayer;

        const circleGeo = new THREE.CircleGeometry(radius, 32);
        circleGeo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide
        });

        // Disco piatto colorato sul terreno
        this.mesh = new THREE.Mesh(circleGeo, mat);
        this.mesh.position.set(pos.x, 0.08, pos.z);
        this.scene.add(this.mesh);

        if (withCrystals && vfx) {
            vfx.spawnDiamondSpikes(pos, radius, duration, false);
        }
    }

    /**
     * Aggiorna durata, dissolvenza visiva e applica danni ai bersagli dentro il raggio.
     * @param {Game} game - Istanza del gioco per accedere a nemici e giocatore.
     */
    update(game) {
        this.life--;
        this.tickTimer--;
        this.mesh.material.opacity = Math.min(0.55, (this.life / this.maxLife) * 0.7 + 0.15);

        if (this.tickTimer <= 0) {
            this.tickTimer = this.tickRate;

            if (this.damagesPlayer) {
                const playerPos2D = new THREE.Vector3(game.player.activeMesh.position.x, 0.08, game.player.activeMesh.position.z);
                if (this.pos.distanceTo(playerPos2D) <= this.radius && game.player.position.y < 1.2) {
                    game.handlePlayerHit();
                }
            } else {
                for (let j = game.enemies.length - 1; j >= 0; j--) {
                    const ePos = game.enemies[j].mesh.position;
                    const enemyPos2D = new THREE.Vector3(ePos.x, 0.08, ePos.z);
                    if (this.pos.distanceTo(enemyPos2D) <= this.radius + 0.6) {
                        game.damageEnemy(j, this.dmg, this.knockback, this.pos);
                    }
                }
            }
        }
    }

    /**
     * Verifica se la durata della zona è terminata.
     * @returns {boolean} True se la vita è <= 0.
     */
    isExpired() {
        return this.life <= 0;
    }

    /**
     * Rimuove il disco visivo della zona dalla scena.
     */
    destroy() {
        this.scene.remove(this.mesh);
    }
}