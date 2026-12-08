/**
 * FILE: src/entities/Projectile.js
 * SCOPO: Rappresenta qualsiasi proiettile lanciato dal giocatore (sfere energetiche, semi,
 * massi giganti di Four Arms/Stinkfly) o dai nemici/boss (colpi laser rossi).
 */
import * as THREE from 'three';

// Geometrie condivise per ottimizzare la memoria durante lo spawn di molti proiettili
const SMALL_PROJ_GEO = new THREE.SphereGeometry(0.35, 12, 12);
const BOULDER_GEO = new THREE.DodecahedronGeometry(0.85, 0);

export class Projectile {
    /**
     * Crea un proiettile nella scena e ne imposta direzione, velocità e proprietà di impatto.
     * @param {THREE.Scene} scene - Scena 3D.
     * @param {Object} params - Parametri del proiettile (pos, dir, speed, life, dmg, hitRadius, colorHex, isBoulder, fromEnemy).
     */
    constructor(scene, { pos, dir, speed = 0.38, life = 90, dmg = 2, hitRadius = 1.3, colorHex = 0x2ecc71, isBoulder = false, fromEnemy = false }) {
        // Riferimento alla scena per la rimozione finale
        this.scene = scene;
        // Vettore direzione normalizzato sul piano orizzontale
        this.dir = dir.clone().normalize();
        // Velocità di avanzamento per frame
        this.speed = speed;
        // Tempo di vita residuo in frame
        this.life = life;
        // Danno inflitto all'impatto
        this.dmg = dmg;
        // Raggio della sfera di collisione
        this.hitRadius = hitRadius;
        // True se è un masso rotante (Four Arms / Stinkfly)
        this.isBoulder = isBoulder;
        // True se sparato da un nemico o un boss (colpisce il giocatore)
        this.fromEnemy = fromEnemy;

        const geo = isBoulder ? BOULDER_GEO : SMALL_PROJ_GEO;
        const mat = isBoulder
            ? new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.9 })
            : new THREE.MeshBasicMaterial({ color: colorHex });

        // Mesh 3D visibile nella scena
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.position.copy(pos);
        if (isBoulder) this.mesh.castShadow = true;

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