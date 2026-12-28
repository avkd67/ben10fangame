/**
 * FILE: src/abilities/aliens/WildvineAbility.js
 * SCOPO: Gestisce il moveset di Wildvine:
 *        - LMB / E: Vine Whip (colpo frusta ad arco frontale)
 *        - RMB / F: Seed Pods (pianta fino a 3 boccioli/torrette organiche che sparano semi automaticamente ai nemici vicini)
 *        - SHIFT: Sky-Swing (oscillazione aerea con liana)
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

// Parametri personalizzabili di Wildvine
const WILDVINE_PARAMS = {
    // Configurazione torrette di semi (RMB / F)
    podCastDelay: 6,              // Ritardo in frame prima della posa del bocciolo
    podMaxActive: 3,              // Numero massimo di boccioli/torrette contemporaneamente attivi
    podDurationFrames: 600,       // Durata di ogni bocciolo in frame (10s a 60 FPS)
    podRange: 11.5,               // Raggio di rilevamento nemici del bocciolo
    podFireInterval: 34,          // Cadenza di tiro dei semi in frame (~0.56s)
    podDamageRatio: 0.35,         // Moltiplicatore su secondaryDmg per ogni seme sparato (350 dmg base)
    podSeedSpeed: 0.44,           // Velocità dei semi sparati dal bocciolo
    podSeedRadius: 1.0,           // Raggio d'impatto dei singoli semi
    podColor: 0x2ecc71,           // Verde brillante del bocciolo
    podCoreColor: 0xf1c40f,       // Nucleo dorato pulsante del bocciolo
    // Configurazione Sky-Swing (SHIFT)
    tetherColor: 0x27ae60         // Colore verde della liana per lo Sky-Swing
};

const WILDVINE_ABILITIES = {
    primary:   { name: 'Wild Whip',  cooldown: 0.45 },
    secondary: { name: 'Plant',  cooldown: 3.5  },
    shift:     { name: 'Vine Swing',  cooldown: 4.5  }
};

export class WildvineAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, WILDVINE_ABILITIES);
        this.pods = [];
    }

    onTransform(player) {
        super.onTransform(player);
        this._clearPods();
        this._syncHud(player);
    }

    onRevert(player) {
        super.onRevert(player);
        this._clearPods();
    }

    onSecondary(player) {
        const secDmg = player.activeAlien.secondaryDmg || 1000;
        const seedDmg = Math.max(50, Math.round(secDmg * WILDVINE_PARAMS.podDamageRatio));

        this.scheduleCast(WILDVINE_PARAMS.podCastDelay, () => {
            if (!player.activeAlien || player.activeAlien.id !== 'wildvine') return;

            const activeM = player.activeMesh;
            const forward = player.getForwardVector();
            const spawnPos = new THREE.Vector3(
                THREE.MathUtils.clamp(activeM.position.x + forward.x * 1.6, -23.5, 23.5),
                0,
                THREE.MathUtils.clamp(activeM.position.z + forward.z * 1.6, -23.5, 23.5)
            );

            // Se abbiamo già raggiunto il limite massimo, rimuoviamo il bocciolo più vecchio
            if (this.pods.length >= WILDVINE_PARAMS.podMaxActive) {
                const oldest = this.pods.shift();
                this._destroyPod(oldest);
            }

            const pod = this._createSeedPod(spawnPos, seedDmg);
            this.pods.push(pod);

            this.game.vfx.spawnTemporaryRing(spawnPos, 1.8, WILDVINE_PARAMS.podColor, false, 0);
            this._syncHud(player);
        });
    }

    onShiftPress(player) {
        player.startSwing(WILDVINE_PARAMS.tetherColor);
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);
        if (this.pods.length === 0) return;

        for (let i = this.pods.length - 1; i >= 0; i--) {
            const pod = this.pods[i];
            pod.life--;
            pod.fireTimer++;
            pod.pulsePhase += 0.14;

            // Animazione organica: apertura/pulsazione del nucleo e rotazione dei petali
            const pulseScale = 1 + Math.sin(pod.pulsePhase) * 0.12;
            pod.coreMesh.scale.set(pulseScale, pulseScale, pulseScale);
            pod.crownGroup.rotation.y += 0.04;

            // Rimpicciolimento negli ultimi 45 frame prima di appassire
            if (pod.life < 45) {
                const fadeScale = Math.max(0.05, pod.life / 45);
                pod.mesh.scale.set(fadeScale, fadeScale, fadeScale);
            }

            // Cerca il nemico vivo più vicino nel raggio e spara un seme
            if (pod.fireTimer >= WILDVINE_PARAMS.podFireInterval) {
                const target = this._findNearestEnemy(pod.mesh.position, WILDVINE_PARAMS.podRange);
                if (target) {
                    pod.fireTimer = 0;
                    const shootOrigin = pod.mesh.position.clone();
                    shootOrigin.y = 0.95;

                    const dir = new THREE.Vector3().subVectors(target.mesh.position, pod.mesh.position);
                    dir.y = 0;
                    if (dir.lengthSq() > 0.0001) {
                        dir.normalize();
                    } else {
                        dir.set(0, 0, 1);
                    }

                    // Effetto visivo rapido di sparo dal bocciolo
                    pod.coreMesh.scale.set(1.45, 1.45, 1.45);
                    this.game.spawnProjectile({
                        pos: shootOrigin,
                        dir,
                        speed: WILDVINE_PARAMS.podSeedSpeed,
                        life: 55,
                        dmg: pod.dmg,
                        hitRadius: WILDVINE_PARAMS.podSeedRadius,
                        colorHex: WILDVINE_PARAMS.podCoreColor,
                        fromEnemy: false
                    });
                }
            }

            if (pod.life <= 0) {
                this._destroyPod(pod);
                this.pods.splice(i, 1);
                this._syncHud(player);
            }
        }
    }

    _createSeedPod(pos, dmg) {
        const group = new THREE.Group();
        group.position.copy(pos);

        // Base bulbosa verde
        const baseMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.52, 0.65, 10),
            new THREE.MeshStandardMaterial({
                color: 0x1e8449,
                roughness: 0.6
            })
        );
        baseMesh.position.y = 0.325;
        baseMesh.castShadow = true;
        group.add(baseMesh);

        // Corona di 4 petali/foglie
        const crownGroup = new THREE.Group();
        crownGroup.position.y = 0.72;
        const petalGeo = new THREE.ConeGeometry(0.22, 0.55, 5);
        const petalMat = new THREE.MeshStandardMaterial({
            color: WILDVINE_PARAMS.podColor,
            emissive: 0x0b5345,
            roughness: 0.4
        });

        for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2;
            const petal = new THREE.Mesh(petalGeo, petalMat);
            petal.position.set(Math.cos(angle) * 0.32, 0.05, Math.sin(angle) * 0.32);
            petal.rotation.z = -Math.cos(angle) * 0.65;
            petal.rotation.x = Math.sin(angle) * 0.65;
            crownGroup.add(petal);
        }
        group.add(crownGroup);

        // Seme luminoso centrale che spara
        const coreMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.26, 12, 12),
            new THREE.MeshBasicMaterial({ color: WILDVINE_PARAMS.podCoreColor })
        );
        coreMesh.position.y = 0.85;
        group.add(coreMesh);

        // Anello sottile a terra che indica il raggio d'azione della torretta
        const rangeRing = new THREE.Mesh(
            new THREE.RingGeometry(WILDVINE_PARAMS.podRange - 0.12, WILDVINE_PARAMS.podRange, 36),
            new THREE.MeshBasicMaterial({
                color: WILDVINE_PARAMS.podColor,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.22
            })
        );
        rangeRing.rotation.x = -Math.PI / 2;
        rangeRing.position.y = 0.05;
        group.add(rangeRing);

        this.game.scene.add(group);

        return {
            mesh: group,
            crownGroup,
            coreMesh,
            dmg,
            life: WILDVINE_PARAMS.podDurationFrames,
            fireTimer: Math.floor(WILDVINE_PARAMS.podFireInterval * 0.65),
            pulsePhase: Math.random() * Math.PI * 2
        };
    }

    _findNearestEnemy(origin, maxRange) {
        let nearest = null;
        let bestDistSq = maxRange * maxRange;

        for (let i = 0; i < this.game.enemies.length; i++) {
            const enemy = this.game.enemies[i];
            if (!enemy || enemy.hp <= 0) continue;
            const dx = enemy.mesh.position.x - origin.x;
            const dz = enemy.mesh.position.z - origin.z;
            const dSq = dx * dx + dz * dz;
            if (dSq <= bestDistSq) {
                bestDistSq = dSq;
                nearest = enemy;
            }
        }
        return nearest;
    }

    _destroyPod(pod) {
        if (!pod || !pod.mesh) return;
        this.game.scene.remove(pod.mesh);
        pod.mesh.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }

    _clearPods() {
        for (const pod of this.pods) {
            this._destroyPod(pod);
        }
        this.pods = [];
    }

    _syncHud(player) {
        const count = this.pods.length;
        this.abilityMeta.secondary.name = count > 0
            ? `Seed Pods (${count}/${WILDVINE_PARAMS.podMaxActive})`
            : 'Seed Pods';
        this.game.events.emit(
            'player:extraStatus',
            count > 0 ? `Active Seed Pods: ${count}/${WILDVINE_PARAMS.podMaxActive}` : ''
        );
    }
}
