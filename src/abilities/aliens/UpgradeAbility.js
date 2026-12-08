/**
 * FILE: src/abilities/aliens/UpgradeAbility.js
 * SCOPO: Gestisce la meccanica di possessione tecnologica di Upgrade: genera cubi tecnologici
 * nell'arena e permette di fondervisi (F) per ottenere attacchi laser a distanza o schianti ad area
 * usando secondaryDmg (1000 di default).
 */
import * as THREE from 'three';

export class UpgradeAbility {
    /**
     * Inizializza la lista degli oggetti tecnologici e lo stato di possessione.
     * @param {Game} game - Riferimento al gioco.
     */
    constructor(game) {
        this.game = game;
        // Array dei cubi interattivi generati nell'arena
        this.objects = [];
        // Riferimento all'oggetto attualmente posseduto (null se in forma libera)
        this.possessed = null;
    }

    /**
     * Alla trasformazione in Upgrade genera 4 cubi tecnologici di dimensioni e modalità diverse.
     */
    onTransform() {
        this.onRevert();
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
     * Con F possiede l'oggetto vicino; se già fuso, spara un laser (cubi piccoli) o fa uno schianto (cubi grandi).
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
                    speed: 0.42,
                    life: 90,
                    dmg: secDmg,
                    hitRadius: 1.3,
                    colorHex: 0x00ff66
                });
            } else {
                const hitRadius = obj.size + 3.2;
                this.game.vfx.showSpinRing(obj.mesh.position, hitRadius, 0x00ff66, 16);
                for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                    const dist = obj.mesh.position.distanceTo(this.game.enemies[i].mesh.position);
                    if (dist <= hitRadius) {
                        this.game.damageEnemy(i, secDmg, 2.5, obj.mesh.position);
                    }
                }
            }
        }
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
        this.game.events.emit(
            'player:hintChanged',
            `POSSESSED (${obj.combatMode.toUpperCase()}) - E: Spin | F: ${obj.combatMode === 'melee' ? 'Slam' : 'Laser'} (1000) | SHIFT: Exit`
        );
    }

    /**
     * Separa Upgrade dall'oggetto posseduto e ripristina il modello normale accanto ad esso.
     * @param {Player} player - Istanza del giocatore.
     */
    exitPossession(player) {
        if (!this.possessed) return;
        const obj = this.possessed;
        obj.mesh.material.color.setHex(obj.originalColor);
        obj.mesh.material.emissive.setHex(0x004422);

        player.position.set(obj.mesh.position.x + obj.size + 0.8, 0, obj.mesh.position.z);
        player.root.visible = true;
        this.possessed = null;

        if (player.activeAlien && player.activeAlien.id === 'upgrade') {
            player.speed = player.activeAlien.speed;
            this.game.events.emit('player:hintChanged', player.activeAlien.desc);
        }
    }

    /**
     * Pulisce tutti gli oggetti interattivi dalla scena quando si esce dalla forma Upgrade.
     * @param {Player} player - Istanza del giocatore.
     */
    onRevert(player) {
        if (this.possessed && player) this.exitPossession(player);
        this.objects.forEach(obj => this.game.scene.remove(obj.mesh));
        this.objects = [];
    }
}