/**
 * FILE: src/abilities/aliens/UpgradeAbility.js
 * SCOPO: Gestisce la meccanica di possessione tecnologica di Upgrade: genera cubi tecnologici
 * nell'arena e permette di fondervisi (F) per ottenere attacchi laser a distanza (cubi piccoli)
 * o un Optic Blast cilindrico continuo orientabile con il mouse (cubi grandi).
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

const UPGRADE_ABILITIES = {
    primary:   { name: 'Slimy Slap',  cooldown: 0.40 },
    secondary: { name: 'Tech Merge',  cooldown: 0.50 },
    shift:     { name: 'Exit Merge',  cooldown: 0.50 }
};

const OPTIC_BEAM_PARAMS = {
    length: 14.0,
    radius: 0.55,
    tickRate: 8,         // Infligge danno ogni 8 frame (~7.5 volte al secondo)
    maxHoldFrames: 180,  // Durata massima continua: 3 secondi
    knockback: 0.45,
    cooldownSec: 3.5
};

export class UpgradeAbility extends BaseAlienAbility {
    /**
     * Inizializza la lista degli oggetti tecnologici, lo stato di possessione e la mesh del raggio laser.
     * @param {Game} game - Riferimento al gioco.
     */
    constructor(game) {
        super(game, UPGRADE_ABILITIES);
        // Array dei cubi interattivi generati nell'arena
        this.objects = [];
        // Riferimento all'oggetto attualmente posseduto (null se in forma libera)
        this.possessed = null;

        // Stato e mesh 3D del raggio continuo Optic Blast
        this.isBeaming = false;
        this.beamFrames = 0;
        this.beamMesh = this._createOpticBeamMesh();
    }

    /**
     * Crea il lungo cilindro luminoso del raggio Optic Blast con perno alla base (+Z).
     * @returns {THREE.Mesh}
     */
    _createOpticBeamMesh() {
        const geo = new THREE.CylinderGeometry(
            OPTIC_BEAM_PARAMS.radius * 0.65,
            OPTIC_BEAM_PARAMS.radius,
            OPTIC_BEAM_PARAMS.length,
            14,
            1,
            true
        );
        // Ruota e sposta la geometria in modo che parta dall'origine (0,0,0) e si estenda lungo +Z
        geo.rotateX(Math.PI / 2);
        geo.translate(0, 0, OPTIC_BEAM_PARAMS.length / 2);

        const mat = new THREE.MeshBasicMaterial({
            color: 0x00ff66,
            transparent: true,
            opacity: 0.82,
            side: THREE.DoubleSide
        });

        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        this.game.scene.add(mesh);
        return mesh;
    }

    /**
     * Alla trasformazione in Upgrade genera 4 cubi tecnologici di dimensioni e modalità diverse.
     * @param {Player} player - Istanza del giocatore.
     */
    onTransform(player) {
        super.onTransform(player);
        this.onRevert(player);
        this.configureAbilities({
            secondary: { name: 'Tech Merge', cooldown: 0.50 },
            shift:     { name: 'Exit Merge', cooldown: 0.50 }
        });

        const configs = [
            { size: 1.0, type: 'ranged' },
            { size: 1.4, type: 'ranged' },
            { size: 2.3, type: 'melee' },
            { size: 2.8, type: 'melee' }
        ];

        configs.forEach((cfg, i) => {
            const geo = new THREE.BoxGeometry(cfg.size, cfg.size, cfg.size);
            const mat = new THREE.MeshStandardMaterial({
                color: 0x34495e,
                emissive: 0x004422,
                roughness: 0.3,
                metalness: 0.7
            });
            const mesh = new THREE.Mesh(geo, mat);
            const angle = (i / configs.length) * Math.PI * 2 + 0.5;
            mesh.position.set(Math.cos(angle) * 10, cfg.size / 2, Math.sin(angle) * 10);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.game.scene.add(mesh);

            this.objects.push({
                mesh,
                size: cfg.size,
                combatMode: cfg.type,
                originalColor: 0x34495e
            });
        });
    }

    /**
     * Con F possiede l'oggetto vicino; se già fuso, spara un laser (cubi piccoli)
     * oppure attiva il raggio cilindrico continuo Optic Blast (cubi grandi).
     * @param {Player} player - Istanza del giocatore.
     */
    onSecondary(player) {
        if (!this.possessed) {
            let nearest = null;
            let bestDist = 3.4;
            for (const obj of this.objects) {
                const d = player.position.distanceTo(obj.mesh.position);
                if (d < bestDist) {
                    bestDist = d;
                    nearest = obj;
                }
            }
            if (nearest) this._possess(player, nearest);
        } else {
            const obj = this.possessed;
            const secDmg = (player.activeAlien && player.activeAlien.secondaryDmg) ? player.activeAlien.secondaryDmg : 1000;

            if (obj.combatMode === 'ranged') {
                const forward = new THREE.Vector3(
                    Math.sin(obj.mesh.rotation.y),
                    0,
                    Math.cos(obj.mesh.rotation.y)
                ).normalize();
                const spawnPos = obj.mesh.position.clone();
                spawnPos.y += 0.2;
                this.game.spawnProjectile({
                    pos: spawnPos,
                    dir: forward,
                    speed: 0.46,
                    life: 90,
                    dmg: secDmg,
                    hitRadius: 1.3,
                    colorHex: 0x00ff66
                });
            } else {
                // Cubo grande: attiva il raggio cilindrico continuo Optic Blast
                this.isBeaming = true;
                this.beamFrames = 0;
                this.beamMesh.visible = true;
                this.setSlotActive('secondary', true);
                this._updateBeamTransformAndDamage(player);
            }
        }
    }

    /**
     * Spegne l'Optic Blast e avvia il cooldown dello slot secondario.
     */
    _stopOpticBeam() {
        if (!this.isBeaming) return;
        this.isBeaming = false;
        this.beamFrames = 0;
        this.beamMesh.visible = false;
        this.startCooldown('secondary', OPTIC_BEAM_PARAMS.cooldownSec);
    }

    /**
     * Aggiorna posizione, orientamento e collisioni lungo il cilindro del raggio Optic Blast.
     * @param {Player} player
     */
    _updateBeamTransformAndDamage(player) {
        if (!this.possessed) return;
        const obj = this.possessed;
        const origin = obj.mesh.position.clone();
        origin.y = Math.max(0.85, obj.size * 0.45);

        const forward = new THREE.Vector3(
            Math.sin(obj.mesh.rotation.y),
            0,
            Math.cos(obj.mesh.rotation.y)
        ).normalize();

        // Posiziona e ruota il cilindro esattamente dal fronte del cubo verso la direzione del mouse
        this.beamMesh.position.copy(origin);
        this.beamMesh.rotation.y = obj.mesh.rotation.y;

        // Pulsazione visiva del diametro del raggio
        const pulse = 0.9 + Math.sin(this.beamFrames * 0.5) * 0.18;
        this.beamMesh.scale.set(pulse, pulse, 1);

        // Applica danno periodico a tutti i nemici attraversati dal cilindro
        if (this.beamFrames % OPTIC_BEAM_PARAMS.tickRate === 0) {
            const baseSecDmg = (player.activeAlien && player.activeAlien.secondaryDmg) ? player.activeAlien.secondaryDmg : 1000;
            const tickDmg = Math.round(baseSecDmg * 0.34);

            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const enemyPos = this.game.enemies[i].mesh.position;
                const toEnemy = new THREE.Vector3(enemyPos.x - origin.x, 0, enemyPos.z - origin.z);
                const along = toEnemy.dot(forward);

                // Verifica che il nemico sia davanti al cubo entro la lunghezza del cilindro
                if (along >= 0 && along <= OPTIC_BEAM_PARAMS.length) {
                    const perpDistSq = toEnemy.lengthSq() - along * along;
                    const hitWidth = OPTIC_BEAM_PARAMS.radius + 0.85;
                    if (perpDistSq <= hitWidth * hitWidth) {
                        this.game.damageEnemy(i, tickDmg, OPTIC_BEAM_PARAMS.knockback, origin);
                    }
                }
            }
        }
    }

    /**
     * Aggiorna ogni frame lo stato del raggio continuo Optic Blast (si interrompe se rilasci RMB/F).
     * @param {Player} player
     * @param {InputManager} input
     */
    onUpdate(player, input) {
        super.onUpdate(player, input);

        if (!this.isBeaming) return;

        // Interrompe il raggio se esci dal cubo, rilasci il tasto destro/F o raggiungi la durata massima
        if (!this.possessed || !input.secondaryHeld || this.beamFrames >= OPTIC_BEAM_PARAMS.maxHoldFrames) {
            this._stopOpticBeam();
            return;
        }

        this._updateBeamTransformAndDamage(player);
        this.beamFrames++;
    }

    /**
     * Alla pressione di SHIFT permette di uscire dall'oggetto posseduto.
     * @param {Player} player - Istanza del giocatore.
     */
    onShiftPress(player) {
        if (this.possessed) {
            this.exitPossession(player);
        }
    }

    /**
     * Fonde il giocatore con il cubo selezionato, colorandolo di verde circuito e nascondendo il modello base.
     * @param {Player} player - Istanza del giocatore.
     * @param {Object} obj - Oggetto tecnologico da possedere.
     */
    _possess(player, obj) {
        this.possessed = obj;
        player.root.visible = false;
        obj.mesh.material.color.setHex(0x00ff66);
        obj.mesh.material.emissive.setHex(0x00aa44);
        player.speed = obj.combatMode === 'melee' ? 0.13 : 0.18;

        const isLarge = obj.combatMode === 'melee';
        this.configureAbilities({
            secondary: { name: isLarge ? 'Optic Blast' : 'Laser Shot', cooldown: isLarge ? OPTIC_BEAM_PARAMS.cooldownSec : 1.6 },
            shift:     { name: 'Exit Merge', cooldown: 0.50 }
        });

        this.game.events.emit('player:transformed', {
            name: player.activeAlien.name,
            color: '#' + player.activeAlien.color.toString(16).padStart(6, '0'),
            desc: this.getSummaryText()
        });
    }

    /**
     * Separa Upgrade dall'oggetto posseduto e ripristina il modello normale accanto ad esso.
     * @param {Player} player - Istanza del giocatore.
     */
    exitPossession(player) {
        if (!this.possessed) return;
        this._stopOpticBeam();

        const obj = this.possessed;
        obj.mesh.material.color.setHex(obj.originalColor);
        obj.mesh.material.emissive.setHex(0x004422);

        player.position.set(obj.mesh.position.x + obj.size + 0.8, 0, obj.mesh.position.z);
        player.root.visible = true;
        this.possessed = null;

        this.configureAbilities({
            secondary: { name: 'Tech Merge', cooldown: 0.50 },
            shift:     { name: 'Exit Merge', cooldown: 0.50 }
        });

        if (player.activeAlien && player.activeAlien.id === 'upgrade') {
            player.speed = player.activeAlien.speed;
            this.game.events.emit('player:transformed', {
                name: player.activeAlien.name,
                color: '#' + player.activeAlien.color.toString(16).padStart(6, '0'),
                desc: this.getSummaryText()
            });
        }
    }

    /**
     * Pulisce tutti gli oggetti interattivi dalla scena quando si esce dalla forma Upgrade.
     * @param {Player} player - Istanza del giocatore.
     */
    onRevert(player) {
        super.onRevert(player);
        this.isBeaming = false;
        this.beamFrames = 0;
        if (this.beamMesh) this.beamMesh.visible = false;
        if (this.possessed && player) this.exitPossession(player);
        this.objects.forEach(obj => this.game.scene.remove(obj.mesh));
        this.objects = [];
    }
}