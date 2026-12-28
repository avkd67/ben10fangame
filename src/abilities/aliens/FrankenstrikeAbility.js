/**
 * FILE: src/abilities/aliens/FrankenstrikeAbility.js
 * SCOPO: Gestisce il moveset di Frankenstrike:
 * - RMB / F (caricabile): accumula energia elettrica dal cielo attirando fulmini dall'alto
 *   sempre più intensi; al rilascio scaglia un'ampia tempesta di fulmini A CONO frontale
 *   (con effetto cono 3D scalato e pioggia di saette che copre un'ampia area davanti a sé).
 * - SHIFT: genera attorno a Frankenstrike una zona di danno elettrica persistente dove scoccano
 *   tanti fulmini piccolini che infliggono danni leggeri ma continui ai nemici nell'area.
 */
import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';

const FRANKENSTRIKE_ABILITIES = {
    primary:   { name: '',    cooldown: 0.45 },
    secondary: { name: '',    cooldown: 5.5  },
    shift:     { name: '',  cooldown: 7.5  }
};

// Parametri personalizzabili di Frankenstrike
const FRANKENSTRIKE_PARAMS = {
    // Carica RMB / F (ampio cono frontale)
    maxChargeFrames: 105,          // ~1.75 secondi per raggiungere la carica massima (100%)
    baseRange: 11.5,               // Lunghezza del cono elettrico a carica 0%
    bonusRange: 6.5,               // Lunghezza extra fino a 18.0 a carica 100%
    baseConeAngle: Math.PI / 3.4,  // Semi-apertura ampia già a carica 0% (~53° per lato -> 106° totali)
    bonusConeAngle: Math.PI / 8.5, // Semi-apertura extra fino a ~74° per lato (~148° totali) a carica 100%
    minTargets: 4,                 // Nemici nel cono colpiti anche con tap rapido
    maxExtraTargets: 10,           // Nemici extra colpiti a carica piena (fino a 14 bersagli nel cono)
    minDmgMultiplier: 0.65,        // Moltiplicatore danno a carica 0% (650 su 1000 base)
    maxDmgMultiplier: 2.25,        // Moltiplicatore danno a carica 100% (2250 su 1000 base)
    lightningKnockback: 2.3,       // Spinta frontale del cono elettrico

    // Campo statico SHIFT (tutto attorno al player con fulmini piccolini)
    fieldRadius: 5.4,              // Raggio dell'area elettrica attorno a Frankenstrike
    fieldDuration: 240,           // Durata 4 secondi (240 frame a 60 FPS)
    fieldTickRate: 24,            // Tick di danno ogni 0.4s (10 tick totali)
    fieldTickDmgRatio: 0.22,      // Danno leggero per tick (~220 su 1000 shiftDmg)
    fieldKnockback: 0.35,          // Leggera spinta ad ogni scarica
    miniBoltInterval: 4,           // Frequenza visiva dei fulmini piccolini nell'area (ogni 4 frame)

    colorHex: 0x3498db,            // Blu elettrico Transyliano
    highChargeColorHex: 0x74b9ff   // Azzurro-bianco ad alta tensione
};

export class FrankenstrikeAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, FRANKENSTRIKE_ABILITIES);
        this.isCharging = false;
        this.chargeFrames = 0;
        this.skyBoltTimer = 0;
        this.staticField = null;
    }

    onTransform(player) {
        super.onTransform(player);
        this._resetChargeVisuals(player);
        this._clearStaticField();
    }

    _resetChargeVisuals(player) {
        this.isCharging = false;
        this.chargeFrames = 0;
        this.skyBoltTimer = 0;
        this.setSlotActive('secondary', false);
        if (player) {
            player.isMovementLocked = false;
        }
        if (this.game && this.game.vfx) {
            this.game.vfx.chargeRing.material.color.setHex(0x2ecc71);
            this.game.vfx.updateChargeRing(new THREE.Vector3(), 0, false);
        }
        this.configureAbilities({
            secondary: { name: 'Storm Cone' }
        });
    }

    _clearStaticField() {
        if (this.staticField && this.staticField.mesh) {
            this.game.scene.remove(this.staticField.mesh);
            this.staticField.mesh.geometry.dispose();
            this.staticField.mesh.material.dispose();
        }
        this.staticField = null;
    }

    onSecondary(player) {
        this.isCharging = true;
        this.chargeFrames = 0;
        this.skyBoltTimer = 0;
        this.setSlotActive('secondary', true);
        player.isMovementLocked = true;

        // Primo piccolo fulmine dall'alto all'inizio della carica
        this._spawnSkyLightning(player, 0.05);
    }

    onUpdate(player, input) {
        super.onUpdate(player, input);

        // 1. Aggiorna la carica del cono frontale su RMB / F
        if (this.isCharging) {
            if (input && input.secondaryHeld && this.chargeFrames < FRANKENSTRIKE_PARAMS.maxChargeFrames) {
                this.chargeFrames++;
                const ratio = Math.min(1, this.chargeFrames / FRANKENSTRIKE_PARAMS.maxChargeFrames);
                const activePos = player.activeMesh.position;

                // Cerchio di carica in basso sotto Frankenstrike
                this.game.vfx.chargeRing.material.color.setHex(
                    ratio >= 0.75 ? FRANKENSTRIKE_PARAMS.highChargeColorHex : FRANKENSTRIKE_PARAMS.colorHex
                );
                this.game.vfx.updateChargeRing(activePos, ratio, true);

                // Aggiorna nome slot HUD con % e bersagli nel cono
                const previewTargets = FRANKENSTRIKE_PARAMS.minTargets + Math.round(ratio * FRANKENSTRIKE_PARAMS.maxExtraTargets);
                this.configureAbilities({
                    secondary: { name: `Charge ${Math.round(ratio * 100)}% (${previewTargets}x)` }
                });

                // Fulmini dall'alto sempre più fitti e numerosi durante il caricamento
                this.skyBoltTimer--;
                if (this.skyBoltTimer <= 0) {
                    this._spawnSkyLightning(player, ratio);
                    this.skyBoltTimer = Math.max(2, Math.round(13 - ratio * 11));
                }
            } else {
                this._releaseFrontalCone(player);
            }
        }

        // 2. Aggiorna l'area elettrica attorno a Frankenstrike attivata con SHIFT
        if (this.staticField) {
            this._updateStaticField(player);
        }
    }

    /**
     * Genera fulmini che scendono dall'alto verso Frankenstrike durante il caricamento,
     * aumentando numero di saette piccole e intensità con il tempo di carica.
     */
    _spawnSkyLightning(player, chargeRatio) {
        const origin = player.activeMesh.position;
        const boltCount = 1 + Math.floor(chargeRatio * 3.2);

        for (let b = 0; b < boltCount; b++) {
            const isMainBolt = (b === 0);
            const spread = isMainBolt ? (0.8 + chargeRatio * 1.4) : (1.5 + chargeRatio * 3.0);
            const skyHeight = (isMainBolt ? 10.5 : 7.0) + chargeRatio * 5.5 + Math.random() * 2.5;

            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * spread;

            const skyStart = new THREE.Vector3(
                origin.x + Math.cos(angle) * radius,
                origin.y + skyHeight,
                origin.z + Math.sin(angle) * radius
            );

            const targetSpread = isMainBolt ? 0.35 : (0.6 + chargeRatio * 1.8);
            const tAngle = Math.random() * Math.PI * 2;
            const tRad = Math.random() * targetSpread;
            const groundEnd = new THREE.Vector3(
                origin.x + Math.cos(tAngle) * tRad,
                origin.y + (isMainBolt ? 1.1 : 0.15),
                origin.z + Math.sin(tAngle) * tRad
            );

            const color = (isMainBolt && chargeRatio > 0.65)
                ? FRANKENSTRIKE_PARAMS.highChargeColorHex
                : FRANKENSTRIKE_PARAMS.colorHex;

            this.game.vfx.spawnLightningBolt(skyStart, groundEnd, color, isMainBolt ? 9 : 6);
        }

        if (chargeRatio >= 0.6 && Math.random() < 0.35) {
            this.game.vfx.spawnTemporaryRing(
                origin,
                1.6 + chargeRatio * 1.8,
                FRANKENSTRIKE_PARAMS.highChargeColorHex,
                false
            );
        }
    }

    /**
     * Disegna un ampio cono elettrico 3D a terra + una tempesta di saette che attraversano
     * tutta la superficie del cono frontale per rendere ben leggibile l'area colpita.
     */
    _spawnWideElectricConeVFX(origin, rotY, forward, maxRange, coneAngle, boltColor, chargeRatio) {
        // Dopo rotateX(-Math.PI / 2), l'angolo locale theta corrisponde a (x = cos(theta), z = -sin(theta)).
        // Poiché forward è (sin(rotY), 0, cos(rotY)), il centro del cono frontale si trova a theta = rotY - Math.PI / 2.
        const thetaStart = rotY - Math.PI / 2 - coneAngle;
        const thetaLength = coneAngle * 2;

        // 1. Settore conico piatto luminoso sul terreno (esatta area di impatto frontale)
        const sectorGeo = new THREE.CircleGeometry(maxRange, 36, thetaStart, thetaLength);
        sectorGeo.rotateX(-Math.PI / 2);

        const sectorMat = new THREE.MeshBasicMaterial({
            color: boltColor,
            transparent: true,
            opacity: 0.36 + chargeRatio * 0.14,
            side: THREE.DoubleSide
        });
        const sectorMesh = new THREE.Mesh(sectorGeo, sectorMat);
        sectorMesh.position.set(origin.x, 0.11, origin.z);
        this.game.scene.add(sectorMesh);
        this.game.vfx.tempVisuals.push({ mesh: sectorMesh, life: 15 });

        // 2. Bordo esterno luminoso dell'arco del cono
        const arcGeo = new THREE.RingGeometry(maxRange * 0.94, maxRange, 36, 1, thetaStart, thetaLength);
        arcGeo.rotateX(-Math.PI / 2);
        const arcMat = new THREE.MeshBasicMaterial({
            color: FRANKENSTRIKE_PARAMS.highChargeColorHex,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide
        });
        const arcMesh = new THREE.Mesh(arcGeo, arcMat);
        arcMesh.position.set(origin.x, 0.13, origin.z);
        this.game.scene.add(arcMesh);
        this.game.vfx.tempVisuals.push({ mesh: arcMesh, life: 16 });

        // 3. Ventaglio di fulmini principali che si propagano in avanti lungo tutto il cono
        const rayCount = 6 + Math.round(chargeRatio * 6);
        for (let r = 0; r < rayCount; r++) {
            const t = rayCount === 1 ? 0 : (r / (rayCount - 1)) * 2 - 1;
            const angleOffset = t * coneAngle * 0.96;
            const rayDir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOffset);
            const rayLen = maxRange * (0.85 + Math.random() * 0.15);
            const endPt = origin.clone().addScaledVector(rayDir, rayLen);

            const color = (r % 2 === 0 && chargeRatio > 0.35)
                ? FRANKENSTRIKE_PARAMS.highChargeColorHex
                : boltColor;
            this.game.vfx.spawnLightningBolt(origin, endPt, color, 13);
        }

        // 4. Archi trasversali tra i raggi del cono per creare una rete di fulmini continua
        const crossArcs = 3 + Math.round(chargeRatio * 5);
        for (let c = 0; c < crossArcs; c++) {
            const distFrac = 0.35 + ((c + 0.5) / crossArcs) * 0.6;
            const a1 = (Math.random() - 0.5) * coneAngle * 1.7;
            const a2 = a1 + (Math.random() > 0.5 ? 1 : -1) * (coneAngle * (0.35 + Math.random() * 0.45));
            const clampedA2 = THREE.MathUtils.clamp(a2, -coneAngle, coneAngle);

            const p1 = origin.clone().addScaledVector(
                forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a1),
                maxRange * distFrac
            );
            const p2 = origin.clone().addScaledVector(
                forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), clampedA2),
                maxRange * (distFrac + (Math.random() - 0.5) * 0.12)
            );
            this.game.vfx.spawnLightningBolt(p1, p2, FRANKENSTRIKE_PARAMS.highChargeColorHex, 11);
        }
    }

    /**
     * Scaglia l'ampio cono di fulmini davanti a Frankenstrike, coprendo una vasta area frontale
     * e colpendo più nemici con danno scalato sulla carica.
     */
    _releaseFrontalCone(player) {
        const ratio = Math.min(1, this.chargeFrames / FRANKENSTRIKE_PARAMS.maxChargeFrames);
        const baseSecDmg = (player.activeAlien && player.activeAlien.secondaryDmg) ? player.activeAlien.secondaryDmg : 1000;

        const dmgMult = FRANKENSTRIKE_PARAMS.minDmgMultiplier
            + ratio * (FRANKENSTRIKE_PARAMS.maxDmgMultiplier - FRANKENSTRIKE_PARAMS.minDmgMultiplier);
        const finalDmg = Math.round(baseSecDmg * dmgMult);

        const maxTargets = FRANKENSTRIKE_PARAMS.minTargets + Math.round(ratio * FRANKENSTRIKE_PARAMS.maxExtraTargets);
        const maxRange = FRANKENSTRIKE_PARAMS.baseRange + ratio * FRANKENSTRIKE_PARAMS.bonusRange;
        const coneAngle = FRANKENSTRIKE_PARAMS.baseConeAngle + ratio * FRANKENSTRIKE_PARAMS.bonusConeAngle;
        const knockback = FRANKENSTRIKE_PARAMS.lightningKnockback + ratio * 1.4;
        const boltColor = ratio >= 0.7 ? FRANKENSTRIKE_PARAMS.highChargeColorHex : FRANKENSTRIKE_PARAMS.colorHex;

        const origin = player.activeMesh.position.clone();
        const rotY = player.activeMesh.rotation.y;
        const forward = player.getForwardVector();

        // Ripristina stato carica, movimento e avvia cooldown
        this._resetChargeVisuals(player);
        this.startCooldown('secondary');

        // Fulmine principale dal cielo sui condensatori e cono elettrico ad ampia area
        const apexSky = origin.clone().add(new THREE.Vector3(0, 14, 0));
        this.game.vfx.spawnLightningBolt(apexSky, origin, FRANKENSTRIKE_PARAMS.highChargeColorHex, 14);
        this._spawnWideElectricConeVFX(origin, rotY, forward, maxRange, coneAngle, boltColor, ratio);

        // Trova tutti i nemici dentro l'ampio cono davanti a Frankenstrike
        const frontalCandidates = [];
        for (let i = 0; i < this.game.enemies.length; i++) {
            const enemy = this.game.enemies[i];
            const toEnemy = new THREE.Vector3().subVectors(enemy.mesh.position, origin);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist <= maxRange + 0.6 && dist > 0.01) {
                const dir = toEnemy.clone().normalize();
                if (forward.angleTo(dir) <= coneAngle) {
                    frontalCandidates.push({ index: i, dist, pos: enemy.mesh.position.clone() });
                }
            }
        }

        if (frontalCandidates.length === 0) return;

        frontalCandidates.sort((a, b) => a.dist - b.dist);
        const chosen = frontalCandidates.slice(0, maxTargets);

        const hitList = chosen.map((target, order) => ({
            ...target,
            dmg: Math.round(finalDmg * Math.pow(0.94, order))
        }));

        // Saette dirette dal player a ogni bersaglio colpito nel cono + archi di collegamento
        hitList.forEach((t, idx) => {
            this.game.vfx.spawnLightningBolt(origin, t.pos, boltColor, 14);
            if (idx > 0) {
                this.game.vfx.spawnLightningBolt(hitList[idx - 1].pos, t.pos, FRANKENSTRIKE_PARAMS.highChargeColorHex, 11);
            }
        });

        // Applica i danni partendo dall'indice più alto nell'array game.enemies
        hitList.sort((a, b) => b.index - a.index);
        for (const target of hitList) {
            this.game.damageEnemy(target.index, target.dmg, knockback, origin);
        }
    }

    /**
     * SHIFT: Crea un campo elettrico attorno a Frankenstrike con tanti fulmini piccolini
     * che infliggono danni leggeri ma continui ai nemici nelle vicinanze.
     */
    onShiftPress(player) {
        this._clearStaticField();

        const radius = FRANKENSTRIKE_PARAMS.fieldRadius;
        const geo = new THREE.RingGeometry(0.6, radius, 36);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
            color: FRANKENSTRIKE_PARAMS.colorHex,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        const origin = player.activeMesh.position;
        mesh.position.set(origin.x, 0.09, origin.z);
        this.game.scene.add(mesh);

        this.staticField = {
            mesh,
            life: FRANKENSTRIKE_PARAMS.fieldDuration,
            maxLife: FRANKENSTRIKE_PARAMS.fieldDuration,
            tickTimer: 1,
            boltTimer: 0
        };

        // Raffica iniziale di fulmini piccolini attorno a Frankenstrike
        this._spawnMiniFieldBolts(origin, radius, 7);
    }

    _updateStaticField(player) {
        const sf = this.staticField;
        sf.life--;
        sf.tickTimer--;
        sf.boltTimer--;

        // Il campo resta centrato attorno a Frankenstrike mentre si muove
        const center = player.activeMesh.position;
        sf.mesh.position.set(center.x, 0.09, center.z);
        sf.mesh.rotation.y += 0.04;
        const fadeRatio = Math.max(0, sf.life / sf.maxLife);
        sf.mesh.material.opacity = 0.12 + fadeRatio * 0.28;

        // Genera continuamente fulmini piccolini casuali dentro l'area attorno al player
        if (sf.boltTimer <= 0) {
            sf.boltTimer = FRANKENSTRIKE_PARAMS.miniBoltInterval;
            this._spawnMiniFieldBolts(center, FRANKENSTRIKE_PARAMS.fieldRadius, 3);
        }

        // Applica danni leggeri periodici ai nemici dentro l'area
        if (sf.tickTimer <= 0) {
            sf.tickTimer = FRANKENSTRIKE_PARAMS.fieldTickRate;
            const shiftBase = (player.activeAlien && player.activeAlien.shiftDmg) ? player.activeAlien.shiftDmg : 1000;
            const tickDmg = Math.max(50, Math.round(shiftBase * FRANKENSTRIKE_PARAMS.fieldTickDmgRatio));

            for (let i = this.game.enemies.length - 1; i >= 0; i--) {
                const ePos = this.game.enemies[i].mesh.position;
                const dx = ePos.x - center.x;
                const dz = ePos.z - center.z;
                if (dx * dx + dz * dz <= FRANKENSTRIKE_PARAMS.fieldRadius * FRANKENSTRIKE_PARAMS.fieldRadius) {
                    this.game.vfx.spawnLightningBolt(center, ePos, FRANKENSTRIKE_PARAMS.highChargeColorHex, 6);
                    this.game.damageEnemy(i, tickDmg, FRANKENSTRIKE_PARAMS.fieldKnockback, center);
                }
            }
        }

        if (sf.life <= 0) {
            this._clearStaticField();
        }
    }

    /**
     * Genera fulmini piccolini ravvicinati attorno al player dentro il campo statico dello SHIFT.
     */
    _spawnMiniFieldBolts(center, radius, count = 3) {
        for (let i = 0; i < count; i++) {
            const a1 = Math.random() * Math.PI * 2;
            const r1 = 0.5 + Math.random() * (radius - 0.7);
            const p1 = new THREE.Vector3(
                center.x + Math.cos(a1) * r1,
                0.05 + Math.random() * 0.9,
                center.z + Math.sin(a1) * r1
            );

            const a2 = a1 + (Math.random() - 0.5) * 1.6;
            const r2 = Math.min(radius, Math.max(0.4, r1 + (Math.random() - 0.5) * 2.2));
            const p2 = new THREE.Vector3(
                center.x + Math.cos(a2) * r2,
                0.05 + Math.random() * 1.3,
                center.z + Math.sin(a2) * r2
            );

            const color = Math.random() < 0.45
                ? FRANKENSTRIKE_PARAMS.highChargeColorHex
                : FRANKENSTRIKE_PARAMS.colorHex;
            this.game.vfx.spawnLightningBolt(p1, p2, color, 5);
        }
    }

    onRevert(player) {
        super.onRevert(player);
        this._resetChargeVisuals(player);
        this._clearStaticField();
    }
}