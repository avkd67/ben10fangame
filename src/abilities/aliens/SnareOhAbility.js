/**
 * FILE: src/abilities/aliens/SnareOhAbility.js
 * SCOPO: Gestisce il moveset di Snare-oh:
 *        - LMB / E: Bandage Whip (frustata di bende ad arco frontale)
 *        - RMB / F: Pharaoh's Grasp (afferra i nemici vicini con le bende, li fa ruotare attorno a sé
 *          immobilizzando il giocatore durante il vortice, infligge un danno lieve e li lascia stunnati)
 *        - SHIFT: Bandage Swing (oscillazione aerea con bende)
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

// Parametri personalizzabili di Snare-oh
const SNARE_OH_PARAMS = {
    grabRange: 6.8,               // Raggio di cattura delle bende attorno a Snare-oh
    maxTargets: 6,                // Numero massimo di nemici afferrabili contemporaneamente
    spinDurationFrames: 54,       // Durata della presa/rotazione (0.9s a 60 FPS): player bloccato mentre ruota i nemici
    orbitRadius: 2.5,             // Distanza a cui i nemici ruotano attorno a Snare-oh
    orbitAngularSpeed: 0.24,      // Velocità angolare della rotazione (rad/frame)
    stunDurationFrames: 120,      // Durata dello stun DOPO il rilascio (2.0s a 60 FPS)
    grabDamageRatio: 0.22,        // Danno lieve (22% di secondaryDmg -> ~220 dmg)
    releasePushKnockback: 0.9,    // Leggera spinta radiale al rilascio per separare i nemici
    tetherColor: 0xf4d03f         // Colore dorato delle bende
};

const SNARE_OH_ABILITIES = {
    primary:   { name: 'Mummy Slap',   cooldown: 0.45 },
    secondary: { name: "Pharaoh's Hold", cooldown: 6.0  },
    shift:     { name: 'Ancient Swing',  cooldown: 4.5  }
};

export class SnareOhAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, SNARE_OH_ABILITIES);
        this.isGrabbing = false;
        this.grabTimer = 0;
        this.grabbedEntries = []; // [{ enemy, angle, line }]
    }

    onTransform(player) {
        super.onTransform(player);
        this._cleanupGrabState(player, false);
    }

    onRevert(player) {
        super.onRevert(player);
        this._cleanupGrabState(player, false);
    }

    onSecondary(player) {
        if (this.isGrabbing) return;

        const activeM = player.activeMesh;
        const origin = activeM.position;

        // Trova i nemici più vicini entro grabRange ordinati per distanza
        const candidates = [];
        for (let i = 0; i < this.game.enemies.length; i++) {
            const enemy = this.game.enemies[i];
            if (!enemy || enemy.hp <= 0) continue;
            const dx = enemy.mesh.position.x - origin.x;
            const dz = enemy.mesh.position.z - origin.z;
            const distSq = dx * dx + dz * dz;
            if (distSq <= SNARE_OH_PARAMS.grabRange * SNARE_OH_PARAMS.grabRange) {
                candidates.push({ enemy, distSq, angle: Math.atan2(dz, dx) });
            }
        }

        candidates.sort((a, b) => a.distSq - b.distSq);
        const picked = candidates.slice(0, SNARE_OH_PARAMS.maxTargets);

        // Feedback ad anello dorato delle bende che si espandono
        this.game.vfx.showSpinRing(origin, SNARE_OH_PARAMS.grabRange, SNARE_OH_PARAMS.tetherColor, 20);

        if (picked.length === 0) {
            return;
        }

        // Blocca il movimento del player durante l'animazione di presa e rotazione
        this.isGrabbing = true;
        this.grabTimer = SNARE_OH_PARAMS.spinDurationFrames;
        this.setSlotActive('secondary', true);
        player.isMovementLocked = true;
        player.disablePrimaryDuringShift = true;

        const totalSpinLock = SNARE_OH_PARAMS.spinDurationFrames + SNARE_OH_PARAMS.stunDurationFrames;

        this.grabbedEntries = picked.map((item, idx) => {
            // Distribuisce gli angoli in modo ordinato se più nemici sono vicini, mantenendo il loro settore iniziale
            const baseAngle = picked.length > 1
                ? item.angle + (idx * 0.15)
                : item.angle;

            // Immobilizza il nemico per tutta la durata dello spin + lo stun successivo
            if (typeof item.enemy.applyRoot === 'function') {
                item.enemy.applyRoot(totalSpinLock);
            }

            const line = this._createBandageTether();
            return {
                enemy: item.enemy,
                angle: baseAngle,
                line
            };
        });

        this.game.events.emit('player:extraStatus', `Pharaoh's Grasp: ${this.grabbedEntries.length} trapped!`);
    }

    onShiftPress(player) {
        if (this.isGrabbing) return;
        player.startSwing(SNARE_OH_PARAMS.tetherColor);
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);
        if (!this.isGrabbing) return;

        const activeM = player.activeMesh;
        const center = activeM.position;

        this.grabTimer--;
        // Fa ruotare anche Snare-oh su se stesso mentre avvolge e fa girare i nemici con le bende
        activeM.rotation.y += SNARE_OH_PARAMS.orbitAngularSpeed;

        for (let i = this.grabbedEntries.length - 1; i >= 0; i--) {
            const entry = this.grabbedEntries[i];
            const enemy = entry.enemy;

            // Se il nemico è già morto o stato rimosso, pulisci la sua benda
            if (!enemy || enemy.hp <= 0 || !this.game.enemies.includes(enemy)) {
                this._removeBandageTether(entry.line);
                this.grabbedEntries.splice(i, 1);
                continue;
            }

            entry.angle += SNARE_OH_PARAMS.orbitAngularSpeed;

            // I Boss ruotano leggermente più larghi
            const radius = enemy.isBoss
                ? Math.max(SNARE_OH_PARAMS.orbitRadius + 1.2, (enemy.config.scale?.[0] || 2) * 0.75)
                : SNARE_OH_PARAMS.orbitRadius;

            const targetX = THREE.MathUtils.clamp(center.x + Math.cos(entry.angle) * radius, -23.5, 23.5);
            const targetZ = THREE.MathUtils.clamp(center.z + Math.sin(entry.angle) * radius, -23.5, 23.5);

            enemy.mesh.position.x = targetX;
            enemy.mesh.position.z = targetZ;
            enemy.mesh.rotation.y += 0.35;

            // Aggiorna la benda 3D tra Snare-oh e il nemico rotante
            const posAttr = entry.line.geometry.attributes.position;
            posAttr.setXYZ(0, center.x, center.y + 1.1, center.z);
            posAttr.setXYZ(1, targetX, enemy.mesh.position.y + 0.9, targetZ);
            posAttr.needsUpdate = true;
        }

        // Termina la presa se il timer è scaduto o non ci sono più nemici catturati
        if (this.grabTimer <= 0 || this.grabbedEntries.length === 0) {
            this._finishGrabAndStun(player);
        }
    }

    _finishGrabAndStun(player) {
        const secDmg = player.activeAlien?.secondaryDmg || 1000;
        const lightDmg = Math.max(25, Math.round(secDmg * SNARE_OH_PARAMS.grabDamageRatio));
        const center = player.activeMesh.position;

        for (const entry of this.grabbedEntries) {
            this._removeBandageTether(entry.line);
            const enemy = entry.enemy;
            const idx = this.game.enemies.indexOf(enemy);
            if (idx === -1 || enemy.hp <= 0) continue;

            // Applica lo stun residuo dopo la fine dell'animazione di presa
            if (typeof enemy.applyRoot === 'function') {
                enemy.applyRoot(SNARE_OH_PARAMS.stunDurationFrames);
            }

            // Infligge pochissimo danno al rilascio
            this.game.damageEnemy(idx, lightDmg, SNARE_OH_PARAMS.releasePushKnockback, center);
        }

        this.game.vfx.spawnTemporaryRing(center, SNARE_OH_PARAMS.orbitRadius + 1.0, SNARE_OH_PARAMS.tetherColor, false, 0);

        this.grabbedEntries = [];
        this.isGrabbing = false;
        this.grabTimer = 0;
        player.isMovementLocked = false;
        player.disablePrimaryDuringShift = false;
        this.game.events.emit('player:extraStatus', '');

        // Avvia il cooldown solo ora che la canalizzazione è terminata
        this.startCooldown('secondary');
    }

    _cleanupGrabState(player, applyStun = false) {
        if (applyStun && this.isGrabbing) {
            this._finishGrabAndStun(player);
            return;
        }
        for (const entry of this.grabbedEntries) {
            this._removeBandageTether(entry.line);
        }
        this.grabbedEntries = [];
        this.isGrabbing = false;
        this.grabTimer = 0;
        this.setSlotActive('secondary', false);
        if (player) {
            player.isMovementLocked = false;
            player.disablePrimaryDuringShift = false;
        }
        this.game.events.emit('player:extraStatus', '');
    }

    _createBandageTether() {
        const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(0, 1, 0)
        ]);
        const mat = new THREE.LineBasicMaterial({ color: SNARE_OH_PARAMS.tetherColor });
        const line = new THREE.Line(geo, mat);
        this.game.scene.add(line);
        return line;
    }

    _removeBandageTether(line) {
        if (!line) return;
        this.game.scene.remove(line);
        if (line.geometry) line.geometry.dispose();
        if (line.material) line.material.dispose();
    }
}
