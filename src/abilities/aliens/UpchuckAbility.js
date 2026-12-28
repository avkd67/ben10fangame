/**
 * FILE: src/abilities/aliens/UpchuckAbility.js
 * SCOPO: Gestisce la meccanica unica di Upchuck: ingoiare fino a 5 nemici comuni con la lingua (RMB/F)
 * e risputarli tutti insieme (SHIFT) generando un'esplosione ad area scalata su secondaryDmg (1000).
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

const UPCHUCK_ABILITIES = {
    primary:   { name: 'Perk Punch', cooldown: 0.45 },
    secondary: { name: 'Swallow Up', cooldown: 0.60 },
    shift:     { name: 'Throw Up',  cooldown: 1.50 }
};

const UPCHUCK_PARAMS = {
    maxSwallowed: 5,
    tongueRange: 5.5,
    tongueAngle: Math.PI / 3,
    baseRadius: 2.6,
    radiusPerEnemy: 1.3,
    baseOffset: 2.5,
    offsetPerEnemy: 0.7,
    extraDmgPerEnemy: 250,
    baseKnockback: 2.0,
    knockbackPerEnemy: 0.6,
    zoneDuration: 28,
    zoneTickRate: 30,
    colorHex: 0x2ecc71
};

export class UpchuckAbility extends BaseAlienAbility {
    /**
     * Inizializza il contatore dei nemici ingoiati nello stomaco di Upchuck.
     * @param {Game} game - Riferimento al gioco.
     */
    constructor(game) {
        super(game, UPCHUCK_ABILITIES);
        // Numero di nemici attualmente accumulati (massimo 5)
        this.swallowedCount = 0;
    }

    /**
     * Azzera il contatore e aggiorna l'HUD al momento della trasformazione.
     * @param {Player} player - Istanza del giocatore.
     */
    onTransform(player) {
        super.onTransform(player);
        this.swallowedCount = 0;
        this.updateStatus();
    }

    /**
     * Con RMB/F cattura con la lingua il nemico idoneo più vicino davanti a Upchuck e lo ingoia.
     * @param {Player} player - Istanza del giocatore.
     */
    onSecondary(player) {
        if (this.swallowedCount >= UPCHUCK_PARAMS.maxSwallowed) return;

        const forward = player.getForwardVector();
        let targetIdx = -1;
        let bestDist = UPCHUCK_PARAMS.tongueRange;

        for (let i = 0; i < this.game.enemies.length; i++) {
            const enemy = this.game.enemies[i];
            if (!enemy || enemy.isBoss || (enemy.config && enemy.config.canBeSwallowed === false)) continue;

            const toEnemy = new THREE.Vector3().subVectors(enemy.mesh.position, player.position);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist <= bestDist && dist > 0.01) {
                toEnemy.normalize();
                if (forward.angleTo(toEnemy) <= UPCHUCK_PARAMS.tongueAngle) {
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
        const radius = UPCHUCK_PARAMS.baseRadius + count * UPCHUCK_PARAMS.radiusPerEnemy;
        const forwardOffset = UPCHUCK_PARAMS.baseOffset + count * UPCHUCK_PARAMS.offsetPerEnemy;
        const damage = baseDmg + (count - 1) * UPCHUCK_PARAMS.extraDmgPerEnemy;
        const knockback = UPCHUCK_PARAMS.baseKnockback + count * UPCHUCK_PARAMS.knockbackPerEnemy;
        const forward = player.getForwardVector();

        const center = new THREE.Vector3(
            player.position.x + forward.x * forwardOffset,
            0.08,
            player.position.z + forward.z * forwardOffset
        );

        this.game.spawnHazardZone({
            pos: center,
            radius,
            duration: UPCHUCK_PARAMS.zoneDuration,
            tickRate: UPCHUCK_PARAMS.zoneTickRate,
            dmg: damage,
            knockback,
            colorHex: UPCHUCK_PARAMS.colorHex,
            withCrystals: false
        });

        this.game.addScore(count * 15);
        this.swallowedCount = 0;
        this.updateStatus();
    }

    /**
     * Resetta il contatore quando termina la trasformazione.
     * @param {Player} player - Istanza del giocatore.
     */
    onRevert(player) {
        super.onRevert(player);
        this.swallowedCount = 0;
    }

    /**
     * Mostra sull'HUD quanti nemici sono stati ingoiati e aggiorna i nomi/stato dei box abilità.
     */
    updateStatus() {
        const count = this.swallowedCount;
        const max = UPCHUCK_PARAMS.maxSwallowed;

        this.configureAbilities({
            secondary: { name: count >= max ? 'Stomach Full' : `Swallow (${count}/${max})` },
            shift:     { name: count > 0 ? `Spit AoE (${count}x)` : 'Acid Spit (Empty)' }
        });

        this.game.events.emit(
            'player:extraStatus',
            `Swallowed: ${count} / ${max} (RMB/F: Swallow | SHIFT: Spit AoE)`
        );
    }
}