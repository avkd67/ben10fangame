/**
 * FILE: src/entities/Projectile.js
 * SCOPO: Rappresenta un singolo proiettile lanciato dal giocatore o da un boss/nemico.
 *        Supporta proiettili standard, massi rotanti e cristalli a doppia punta di Diamondhead.
 */
import * as THREE from 'three';

const SMALL_PROJ_GEO = new THREE.SphereGeometry(0.26, 8, 8);
const BOULDER_GEO = new THREE.DodecahedronGeometry(0.55, 0);

// Cristallo a doppia punta (ottaedro affusolato allineato sull'asse +Z di lookAt)
const CRYSTAL_GEO = new THREE.OctahedronGeometry(0.55, 0);
CRYSTAL_GEO.scale(0.32, 0.32, 1.55);

export class Projectile {
    /**
     * Crea un proiettile nella scena e ne imposta direzione, velocità e proprietà di impatto.
     * @param {THREE.Scene} scene - Scena 3D.
     * @param {Object} params - Parametri del proiettile (pos, dir, speed, life, dmg, hitRadius, colorHex, isBoulder, fromEnemy).
     */
    constructor(scene, {
        pos,
        dir,
        speed = 0.38,
        life = 90,
        dmg = 2,
        hitRadius = 1.3,
        colorHex = 0x2ecc71,
        isBoulder = false,
        isCrystal = false,
        fromEnemy = false,
        rootFrames = 0
    }) {
        // Riferimento alla scena per la rimozione finale
        this.scene = scene;
        this.dir = dir.clone().normalize();
        this.speed = speed;
        this.life = life;
        this.dmg = dmg;
        this.hitRadius = hitRadius;
        this.isBoulder = isBoulder;
        this.isCrystal = isCrystal;
        this.fromEnemy = fromEnemy;
        this.rootFrames = rootFrames;

        const geo = isBoulder ? BOULDER_GEO : (isCrystal ? CRYSTAL_GEO : SMALL_PROJ_GEO);
        const mat = isBoulder
            ? new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.9 })
            : isCrystal
                ? new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35, roughness: 0.25 })
                : new THREE.MeshBasicMaterial({ color: colorHex });

        // mesh 3d visibile nella scena
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.position.copy(pos);

        if (isCrystal) {
            this.mesh.lookAt(pos.clone().add(this.dir));
        }
        if (isBoulder) {
            this.mesh.castShadow = true;
        }

        this.scene.add(this.mesh);
    }

    /**
     * Muove il proiettile lungo la sua traiettoria, fa ruotare i massi e decrementa la vita.
     */
    update() {
        this.mesh.position.addScaledVector(this.dir, this.speed);
        if (this.isBoulder) {
            this.mesh.rotation.x += 0.15;
            this.mesh.rotation.z += 0.12;
        } else if (this.isCrystal) {
            this.mesh.rotation.z += 0.18;
        }
        this.life--;
    }

    /**
     * Indica se il proiettile ha esaurito la sua portata ed è da eliminare.
     * @returns {boolean} True se la vita è <= 0.
     */
    isExpired() {
        return this.life <= 0;
    }

    /**
     * Rimuove la mesh del proiettile dalla scena 3D.
     */
    destroy() {
        this.scene.remove(this.mesh);
    }
}