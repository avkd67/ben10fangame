/**
 * FILE: src/abilities/aliens/UpchuckAbility.js
 * SCOPO: Gestisce la meccanica unica di Upchuck: ingoiare fino a 5 nemici comuni con la lingua (F)
 * e risputarli tutti insieme (SHIFT) generando un'esplosione ad area scalata su secondaryDmg (1000).
 */
import * as THREE from 'three';

export class UpchuckAbility {
    /**
     * Inizializza il contatore dei nemici ingoiati nello stomaco di Upchuck.
     * @param {Game} game - Riferimento al gioco.
     */
    constructor(game) {
        this.game = game;
        // Numero di nemici attualmente accumulati (massimo 5)
        this.swallowedCount = 0;
    }

    /**
     * Azzera il contatore e aggiorna l'HUD al momento della trasformazione.
     */
    onTransform() {
        this.swallowedCount = 0;
        this.updateStatus();
    }

    /**
     * Con F cattura con la lingua il nemico idoneo più vicino davanti a Upchuck e lo ingoia.
     * @param {Player} player - Istanza del giocatore.
     */
    onSecondary(player) {
        if (this.swallowedCount >= 5) return;

        const forward = player.getForwardVector();
        let targetIdx = -1;
        let bestDist = 4.8;

        for (let i = 0; i < this.game.enemies.length; i++) {
            const enemy = this.game.enemies[i];
            if (enemy.isBoss || enemy.config.canBeSwallowed === false) continue;

            const toEnemy = new THREE.Vector3().subVectors(enemy.mesh.position, player.position);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist < bestDist && dist > 0.01) {
                toEnemy.normalize();
                if (forward.angleTo(toEnemy) <= Math.PI / 3) {
                    bestDist = dist;
                    targetIdx = i;
                }
            }
        }

        if (targetIdx !== -1) {
            const enemy = this.game.enemies[targetIdx];
            this.game.vfx.spawnTongueLine(player.position, enemy.mesh.position);
            enemy.destroy();
            this.game.enemies.splice(targetIdx, 1);
            this.swallowedCount++;
            this.updateStatus();
        }
    }

    /**
     * Con SHIFT sputa una sfera acida che crea una zona esplosiva davanti a Upchuck
     * con danno base secondaryDmg (1000) aumentato di 250 per ogni nemico extra ingoiato.
     * @param {Player} player - Istanza del giocatore.
     */
    onShiftPress(player) {
        const count = this.swallowedCount;
        if (count <= 0) return;

        const baseDmg = (player.activeAlien && player.activeAlien.secondaryDmg) ? player.activeAlien.secondaryDmg : 1000;
        const radius = 2.6 + count * 1.3;
        const forwardOffset = 2.5 + count * 0.7;
        const damage = baseDmg + (count - 1) * 250;
        const knockback = 2.0 + count * 0.6;
        const forward = player.getForwardVector();

        const center = new THREE.Vector3(
            player.position.x + forward.x * forwardOffset,
            0.08,
            player.position.z + forward.z * forwardOffset
        );

        this.game.spawnHazardZone({
            pos: center,
            radius,
            duration: 28,
            tickRate: 30,
            dmg: damage,
            knockback,
            colorHex: 0x2ecc71,
            withCrystals: false
        });

        this.game.addScore(count * 15);
        this.swallowedCount = 0;
        this.updateStatus();
    }

    /**
     * Resetta il contatore quando termina la trasformazione.
     */
    onRevert() {
        this.swallowedCount = 0;
    }

    /**
     * Mostra sull'HUD quanti nemici sono stati ingoiati.
     */
    updateStatus() {
        this.game.events.emit(
            'player:extraStatus',
            `Swallowed: ${this.swallowedCount} / 5 (F: Swallow | SHIFT: Spit AoE)`
        );
    }
}