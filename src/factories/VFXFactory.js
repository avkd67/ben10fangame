/**
 * FILE: src/factories/VFXFactory.js
 * SCOPO: Gestisce tutti gli effetti visivi (VFX) 3D della scena: anelli di attacco frontali e a 360°,
 * indicatore di caricamento Hold-E, cono di fiamme/suono, liana per lo swing, cristalli di Diamondhead,
 * lingua di Upchuck, numeri di danno flottanti sopra i bersagli colpiti e barre della vita 3D a vista.
 */
import * as THREE from 'three';

export class VFXFactory {
    /**
     * Inizializza le geometrie, i materiali e le mesh riutilizzabili per gli effetti visivi.
     * @param {THREE.Scene} scene - Scena Three.js in cui aggiungere gli effetti.
     */
    constructor(scene) {
        // Riferimento alla scena 3D
        this.scene = scene;
        // Lista di mesh temporanee con durata in frame (es. cristalli, lingua di Upchuck)
        this.tempVisuals = [];
        // Lista di sprite numerici che salgono verso l'alto mostrando il danno inflitto
        this.floatingTexts = [];

        // Geometria ad arco di 180° per l'attacco primario frontale
        this.semiGeo = new THREE.RingGeometry(0.9, 2.4, 24, 1, Math.PI, Math.PI);
        this.semiGeo.rotateX(-Math.PI / 2);
        // Mesh visiva del semicerchio frontale
        this.semiRing = new THREE.Mesh(
            this.semiGeo,
            new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide, transparent: true, opacity: 0 })
        );
        this.semiRing.position.y = 0.12;
        this.scene.add(this.semiRing);

        // Mesh visiva dell'anello completo a 360° per lo Spin caricato
        this.attackRing = new THREE.Mesh(
            new THREE.RingGeometry(1.2, 2.4, 32),
            new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide, transparent: true, opacity: 0 })
        );
        this.attackRing.rotation.x = -Math.PI / 2;
        this.attackRing.position.y = 0.1;
        this.scene.add(this.attackRing);

        // Anello che si espande sotto il giocatore durante il caricamento Hold-E
        this.chargeRing = new THREE.Mesh(
            new THREE.RingGeometry(0.4, 2.4, 32),
            new THREE.MeshBasicMaterial({ color: 0x2ecc71, side: THREE.DoubleSide, transparent: true, opacity: 0 })
        );
        this.chargeRing.rotation.x = -Math.PI / 2;
        this.chargeRing.position.y = 0.13;
        this.scene.add(this.chargeRing);

        // Geometria conica orientata in avanti per fiamme, urla soniche e raggi
        const coneGeo = new THREE.ConeGeometry(2.6, 6.0, 24, 1, true);
        coneGeo.translate(0, -3.0, 0);
        coneGeo.rotateX(-Math.PI / 2);
        this.coneMat = new THREE.MeshBasicMaterial({
            color: 0xff5722,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide
        });
        this.coneMesh = new THREE.Mesh(coneGeo, this.coneMat);
        this.scene.add(this.coneMesh);

        // Linea 3D usata come liana/benda durante lo swing aereo
        this.vineMat = new THREE.LineBasicMaterial({ color: 0x27ae60 });
        const vineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 14, 0)
        ]);
        this.vineLine = new THREE.Line(vineGeo, this.vineMat);
        this.vineLine.visible = false;
        this.scene.add(this.vineLine);

        // Timer di dissolvenza in frame per i tre effetti principali
        this.semiTimer = 0;
        this.spinRingTimer = 0;
        this.coneTimer = 0;

        this._initTransformBubble();
    }

    /**
     * Inizializza la bolla nera con contorno colorato (verde per trasformazione, rosso per detrasformazione).
     * Chiamalo nel constructor di VFXFactory.
     */
    _initTransformBubble() {
        this.transformBubbleGroup = new THREE.Group();
        this.transformBubbleGroup.visible = false;
        this.transformBubbleGroup.renderOrder = 999;

        // Nucleo nero opaco che avvolge il personaggio durante lo switch
        const innerGeo = new THREE.SphereGeometry(1, 24, 24);
        this.transformInnerMat = new THREE.MeshBasicMaterial({
            color: 0x050508,
            transparent: true,
            opacity: 0,
            depthWrite: false
        });
        const innerMesh = new THREE.Mesh(innerGeo, this.transformInnerMat);

        // Guscio esterno (contorno verde o rosso luminoso)
        const rimGeo = new THREE.SphereGeometry(1.12, 24, 24);
        this.transformRimMat = new THREE.MeshBasicMaterial({
            color: 0x2ecc71,
            transparent: true,
            opacity: 0,
            side: THREE.BackSide,
            depthWrite: false
        });
        const rimMesh = new THREE.Mesh(rimGeo, this.transformRimMat);

        this.transformBubbleGroup.add(innerMesh);
        this.transformBubbleGroup.add(rimMesh);
        this.scene.add(this.transformBubbleGroup);
    }

    /**
     * Anima la bolla nera con contorno colorato attorno al personaggio.
     * @param {THREE.Vector3} targetPos - Posizione del personaggio.
     * @param {number} progress - Avanzamento da 0.0 (inizio) a 1.0 (fine).
     * @param {number} radius - Raggio della bolla.
     * @param {number} rimColorHex - Colore del contorno (0x2ecc71 verde, 0xff2a2a rosso).
     */
    updateTransformBubble(targetPos, progress, radius = 2.2, rimColorHex = 0xff2a2a) {
        if (!this.transformBubbleGroup) this._initTransformBubble();

        if (progress <= 0 || progress >= 1) {
            this.transformBubbleGroup.visible = false;
            this.transformInnerMat.opacity = 0;
            this.transformRimMat.opacity = 0;
            return;
        }

        this.transformBubbleGroup.visible = true;
        this.transformBubbleGroup.position.set(targetPos.x, targetPos.y + radius * 0.55, targetPos.z);
        this.transformRimMat.color.setHex(rimColorHex);

        // Pulsazione rapida nera + alone esterno colorato
        const pulse = Math.abs(Math.sin(progress * Math.PI * 6));
        const envelope = Math.sin(progress * Math.PI);
        const scale = radius * (0.78 + 0.52 * envelope);

        this.transformBubbleGroup.scale.set(scale, scale * 1.15, scale);
        this.transformInnerMat.opacity = Math.min(0.96, 0.35 + 0.65 * pulse * envelope);
        this.transformRimMat.opacity = Math.min(0.95, 0.45 + 0.55 * envelope);
    }

    /**
     * Crea un gruppo 3D contenente una barra della vita a vista (sfondo nero + barra colorata)
     * che punta sempre verso la telecamera (THREE.Sprite).
     * @param {number} width - Larghezza della barra nel mondo 3D.
     * @param {number} height - Altezza della barra nel mondo 3D.
     * @param {number} fillColorHex - Colore esadecimale del riempimento (es. verde per player, rosso per nemici).
     * @returns {{group: THREE.Group, update: Function}} Oggetto con il gruppo da attaccare all'entità e funzione di aggiornamento.
     */
    createWorldHealthBar(width = 1.6, height = 0.22, fillColorHex = 0xe74c3c) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');

        const texture = new THREE.CanvasTexture(canvas);
        const spriteMat = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(width, height, 1);

        const hexFill = '#' + fillColorHex.toString(16).padStart(6, '0');

        const updateBar = (hp, maxHp, customColorHex = null) => {
            const ratio = Math.max(0, Math.min(1, hp / maxHp));
            const activeColor = customColorHex
                ? ('#' + customColorHex.toString(16).padStart(6, '0'))
                : hexFill;

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            // Bordo e sfondo scuro
            ctx.fillStyle = 'rgba(15, 20, 25, 0.88)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 3;
            ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);

            // Riempimento proporzionale agli HP rimasti
            ctx.fillStyle = activeColor;
            ctx.fillRect(4, 4, (canvas.width - 8) * ratio, canvas.height - 8);

            texture.needsUpdate = true;
        };

        // Disegna subito la barra al 100%
        updateBar(1, 1);

        return { sprite, update: updateBar };
    }

    /**
     * Genera un numero di danno flottante sopra il punto in cui è avvenuto il colpo.
     * @param {THREE.Vector3} worldPos - Coordinate 3D dell'impatto.
     * @param {number} amount - Quantità di danno da mostrare (es. 500, 1000, 2000).
     * @param {string} colorCss - Colore del testo (es. '#ffeb3b' per colpi critici/alti, '#ff4757' per danno subito).
     */
    spawnDamageNumber(worldPos, amount, colorCss = '#ffffff') {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Contorno nero spesso per massima leggibilità su qualsiasi sfondo
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.strokeText(`-${Math.round(amount)}`, canvas.width / 2, canvas.height / 2);

        ctx.fillStyle = colorCss;
        ctx.fillText(`-${Math.round(amount)}`, canvas.width / 2, canvas.height / 2);

        const texture = new THREE.CanvasTexture(canvas);
        const mat = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false
        });
        const sprite = new THREE.Sprite(mat);

        // Leggero scostamento casuale su X/Z per non sovrapporre colpi multipli simultanei
        sprite.position.set(
            worldPos.x + (Math.random() - 0.5) * 0.9,
            worldPos.y + 1.8,
            worldPos.z + (Math.random() - 0.5) * 0.9
        );
        sprite.scale.set(2.4, 0.9, 1);
        this.scene.add(sprite);

        this.floatingTexts.push({
            sprite,
            texture,
            life: 45,
            maxLife: 45
        });
    }

    /**
     * Mostra l'arco frontale di attacco primario nella posizione e direzione indicate.
     * @param {THREE.Vector3} pos - Posizione di origine.
     * @param {number} rotY - Angolo di rotazione sull'asse Y.
     * @param {number} range - Raggio dell'attacco.
     * @param {number} colorHex - Colore esadecimale dell'effetto.
     */
    showSemiRing(pos, rotY, range, colorHex) {
        this.semiRing.position.set(pos.x, 0.12, pos.z);
        this.semiRing.rotation.y = rotY;
        this.semiRing.material.color.setHex(colorHex);
        this.semiRing.material.opacity = 0.9;
        const s = range / 2.3;
        this.semiRing.scale.set(s, s, s);
        this.semiTimer = 14;
    }

    /**
     * Mostra l'anello circolare a 360° per lo Spin o le onde d'urto.
     * @param {THREE.Vector3} pos - Centro dell'anello.
     * @param {number} range - Raggio dell'anello.
     * @param {number} colorHex - Colore esadecimale.
     * @param {number} duration - Durata della dissolvenza in frame.
     */
    showSpinRing(pos, range, colorHex, duration = 18) {
        this.attackRing.position.set(pos.x, 0.1, pos.z);
        this.attackRing.material.color.setHex(colorHex);
        this.attackRing.material.opacity = 0.95;
        const s = range / 2.3;
        this.attackRing.scale.set(s, s, 1);
        this.spinRingTimer = duration;
    }

    /**
     * Attiva l'effetto visivo conico davanti al giocatore.
     * @param {THREE.Vector3} pos - Posizione di partenza.
     * @param {number} rotY - Direzione orizzontale.
     * @param {number} colorHex - Colore del cono.
     * @param {number} duration - Durata in frame.
     */
    showCone(pos, rotY, colorHex, duration = 12) {
        this.coneMesh.position.set(pos.x, pos.y + 0.9, pos.z);
        this.coneMesh.rotation.y = rotY;
        this.coneMat.color.setHex(colorHex);
        this.coneMat.opacity = 0.78;
        this.coneTimer = duration;
    }

    /**
     * Aggiorna la dimensione e l'opacità dell'anello di caricamento Hold-E.
     * @param {THREE.Vector3} pos - Posizione sotto il personaggio.
     * @param {number} progress - Percentuale di carica da 0.0 a 1.0.
     * @param {boolean} visible - Se l'anello deve essere visibile.
     */
    updateChargeRing(pos, progress, visible) {
        if (!visible) {
            this.chargeRing.material.opacity = 0;
            return;
        }
        this.chargeRing.position.set(pos.x, 0.13, pos.z);
        this.chargeRing.scale.set(progress, progress, 1);
        this.chargeRing.material.opacity = 0.25 + progress * 0.55;
    }

    /**
     * Crea un anello o semicerchio indipendente (usato dai cloni di Ditto).
     * @param {THREE.Vector3} pos - Posizione dell'effetto.
     * @param {number} radius - Raggio.
     * @param {number} colorHex - Colore.
     * @param {boolean} isSemi - True per semicerchio, False per cerchio completo.
     * @param {number} rotY - Rotazione Y se semicerchio.
     */
    spawnTemporaryRing(pos, radius, colorHex = 0xf1c40f, isSemi = false, rotY = 0) {
        const geo = isSemi ? this.semiGeo : new THREE.RingGeometry(1.0, 2.2, 24);
        const ring = new THREE.Mesh(
            geo,
            new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        if (!isSemi) ring.rotation.x = -Math.PI / 2;
        else ring.rotation.y = rotY;

        ring.position.set(pos.x, 0.11, pos.z);
        const s = radius / 2.3;
        ring.scale.set(s, s, s);
        this.scene.add(ring);
        this.tempVisuals.push({ mesh: ring, life: 14 });
    }

    /**
     * Genera 14 cristalli di diamante che emergono dal terreno per gli attacchi di Diamondhead.
     * @param {THREE.Vector3} centerPos - Punto centrale dell'area.
     * @param {number} radius - Raggio massimo di distribuzione.
     * @param {number} duration - Durata in frame prima della scomparsa.
     * @param {boolean} aroundPlayer - Se True, lascia libero lo spazio centrale occupato dal giocatore.
     */
    spawnDiamondSpikes(centerPos, radius, duration = 35, aroundPlayer = false) {
        const spikeGeo = new THREE.ConeGeometry(0.32, 1.8, 5);
        const spikeMat = new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            emissive: 0x008888,
            roughness: 0.2
        });

        const count = 14;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
            const dist = aroundPlayer
                ? (1.2 + Math.random() * (radius - 1.2))
                : (Math.random() * (radius * 0.88));
            const spike = new THREE.Mesh(spikeGeo, spikeMat);
            spike.position.set(
                centerPos.x + Math.cos(angle) * dist,
                0.85,
                centerPos.z + Math.sin(angle) * dist
            );
            spike.rotation.z = (Math.random() - 0.5) * 0.45;
            spike.rotation.x = (Math.random() - 0.5) * 0.45;
            spike.castShadow = true;
            this.scene.add(spike);
            this.tempVisuals.push({ mesh: spike, life: duration });
        }
    }

    /**
     * Disegna una saetta zig-zag luminosa tra due punti 3D per gli attacchi elettrici.
     */
    spawnLightningBolt(startPos, endPos, colorHex = 0x3498db, life = 10) {
        const segments = 7;
        const points = [];
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const p = new THREE.Vector3().lerpVectors(startPos, endPos, t);
            p.y += 0.9;
            if (i > 0 && i < segments) {
                p.x += (Math.random() - 0.5) * 0.95;
                p.y += (Math.random() - 0.5) * 0.65;
                p.z += (Math.random() - 0.5) * 0.95;
            }
            points.push(p);
        }
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colorHex }));
        this.scene.add(line);
        this.tempVisuals.push({ mesh: line, life });
    }

    /**
     * Disegna una linea rosa temporanea tra Upchuck e il nemico appena catturato.
     * @param {THREE.Vector3} startPos - Posizione del giocatore.
     * @param {THREE.Vector3} endPos - Posizione del nemico ingoiato.
     */
    spawnTongueLine(startPos, endPos) {
        const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(startPos.x, startPos.y + 0.8, startPos.z),
            new THREE.Vector3(endPos.x, endPos.y + 0.8, endPos.z)
        ]);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xff69b4 }));
        this.scene.add(line);
        this.tempVisuals.push({ mesh: line, life: 10 });
    }

    /**
     * Aggiorna posizione, dissolvenza di tutti gli effetti visivi e sollevamento dei numeri di danno.
     * @param {THREE.Vector3} activePos - Posizione corrente del giocatore.
     * @param {number} activeRotY - Rotazione corrente del giocatore.
     */
    update(activePos, activeRotY) {
        this.semiRing.position.set(activePos.x, 0.12, activePos.z);
        this.semiRing.rotation.y = activeRotY;
        this.attackRing.position.set(activePos.x, 0.1, activePos.z);
        this.coneMesh.position.set(activePos.x, activePos.y + 0.9, activePos.z);
        this.coneMesh.rotation.y = activeRotY;

        if (this.semiTimer > 0) {
            this.semiTimer--;
            this.semiRing.material.opacity = (this.semiTimer / 14) * 0.9;
            if (this.semiTimer <= 0) this.semiRing.material.opacity = 0;
        }

        if (this.spinRingTimer > 0) {
            this.spinRingTimer--;
            this.attackRing.material.opacity = (this.spinRingTimer / 18) * 0.9;
            if (this.spinRingTimer <= 0) this.attackRing.material.opacity = 0;
        }

        if (this.coneTimer > 0) {
            this.coneTimer--;
            this.coneMat.opacity = (this.coneTimer / 12) * 0.78;
            if (this.coneTimer <= 0) this.coneMat.opacity = 0;
        }

        for (let i = this.tempVisuals.length - 1; i >= 0; i--) {
            this.tempVisuals[i].life--;
            if (this.tempVisuals[i].life <= 0) {
                this.scene.remove(this.tempVisuals[i].mesh);
                this.tempVisuals.splice(i, 1);
            }
        }

        // Anima i numeri di danno verso l'alto con dissolvenza morbida
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.life--;
            ft.sprite.position.y += 0.032;
            ft.sprite.material.opacity = Math.min(1, (ft.life / ft.maxLife) * 1.4);

            if (ft.life <= 0) {
                this.scene.remove(ft.sprite);
                ft.texture.dispose();
                ft.sprite.material.dispose();
                this.floatingTexts.splice(i, 1);
            }
        }
    }
}