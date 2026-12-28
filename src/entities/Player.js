/**
 * FILE: src/entities/Player.js
 * SCOPO: Gestisce il personaggio controllato dall'utente (Ben Tennyson e le sue trasformazioni).
 * Coordina movimento WASD relativo alla direzione del mouse, sistema HP (2000 Ben con rigenerazione
 * alla trasformazione, 5000 Alieni con detrasformazione alla morte), barra vita 3D a vista,
 * delega le abilità speciali agli XAbility, timer Omnitrix con lampeggiamento sul bordo schermo e bolla nera di transizione.
 */
import * as THREE from 'three';
import { BEN_CONFIG } from '../data/aliens.js';

// Durata massima della trasformazione in frame (2700 frame = 45 secondi a 60 FPS)
const MAX_ALIEN_DURATION = 2700;
// Tempo massimo di ricarica dell'Omnitrix in frame (600 frame = 10 secondi)
const MAX_COOLDOWN = 600;
// Frame necessari tenendo premuto E per scatenare l'attacco circolare Hold-E (60 = 1 secondo)
const HOLD_THRESHOLD = 60;

export class Player {
    /**
     * Inizializza il nodo radice del giocatore, la sua barra HP 3D a vista e carica il modello di Ben.
     * @param {Game} game - Istanza principale del gioco.
     */
    constructor(game) {
        this.game = game;
        this.root = new THREE.Group();
        this.game.scene.add(this.root);

        this.activeAlien = null;
        this.benHandler = this.game.abilities.defaultHandler;
        this.activeHandler = null;
        this.alienTimer = 0;
        this.cooldown = 0;
        this.speed = BEN_CONFIG.speed;

        this.maxHp = BEN_CONFIG.maxHp;
        this.hp = BEN_CONFIG.maxHp;
        this.invulnFrames = 0;

        this.velocityY = 0;
        this.isGrounded = true;
        this.spinVisualFrames = 0;

        this.isRolling = false;
        this.rollHitCooldown = 0;
        this.swingPhase = 'none';
        this.swingTimer = 0;
        this.swingAnchor = new THREE.Vector3();
        this.swingRadius = 0;
        this.swingDir = new THREE.Vector3();
        this.isIntangible = false;
        this.isMovementLocked = false;

        this.damageReduction = 0;

        // Stato sequenza animata di trasformazione / detrasformazione
        this.isTransitioning = false;
        this._transitionTick = null;
        this._blinkPhase = 0;

        this.sphereGeo = new THREE.SphereGeometry(0.95, 20, 20);
        this.rollMesh = null;

        this.hpBar = this.game.vfx.createWorldHealthBar(1.8, 0.24, 0x2ecc71);
        this.root.add(this.hpBar.sprite);

        this._setVisualModel(BEN_CONFIG);
        this._syncHealthUI();
    }

    /**
     * Scorciatoia per accedere direttamente al vettore posizione del giocatore.
     * @returns {THREE.Vector3} Posizione corrente.
     */
    get position() {
        return this.root.position;
    }

    /**
     * Restituisce la mesh attiva (l'oggetto posseduto se Upgrade è fuso, altrimenti il giocatore).
     * @returns {THREE.Object3D} Oggetto 3D attivo.
     */
    get activeMesh() {
        const upg = this.game.abilities.get('upgrade');
        return (upg && upg.possessed) ? upg.possessed.mesh : this.root;
    }

    /**
     * Calcola il versore direzione frontale verso cui sta guardando il personaggio (verso il mouse).
     * @returns {THREE.Vector3} Vettore normalizzato sul piano XZ.
     */
    getForwardVector() {
        const m = this.activeMesh;
        return new THREE.Vector3(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)).normalize();
    }

    get currentAbilityHandler() {
        return this.activeHandler || this.benHandler;
    }

    /**
     * Sostituisce il modello 3D attuale del giocatore lasciando intatta la barra HP 3D sopra la testa.
     * @param {Object} config - Oggetto configurazione (BEN_CONFIG o un elemento di ALIENS).
     */
    _setVisualModel(config) {
        if (this.currentModelGroup) {
            this.root.remove(this.currentModelGroup);
        }
        const modelGroup = this.game.modelFactory.createCharacterGroup(config);
        modelGroup.userData.onModelLoaded = () => {
            if (this.isIntangible) {
                this._setModelOpacity(0.28);
            }
        };
        this.root.add(modelGroup);
        this.currentModelGroup = modelGroup;

        const height = (config.scale && config.scale[1]) ? config.scale[1] : 1.8;
        this.hpBar.sprite.position.y = height + 0.65;
    }

    /**
     * Aggiorna sia la barra della vita 3D sopra la testa che la barra HP sull'HUD.
     */
    _syncHealthUI() {
        const barColor = this.activeAlien ? 0x3498db : 0x2ecc71;
        this.hpBar.update(this.hp, this.maxHp, barColor);
        this.game.events.emit('player:hpChanged', {
            hp: this.hp,
            maxHp: this.maxHp,
            isAlien: !!this.activeAlien
        });
    }

    /**
     * Rimuove la sfera gialla di Cannonbolt e ripristina la visibilità del modello.
     */
    _cleanupRollState() {
        this.isRolling = false;
        if (this.rollMesh) {
            this.root.remove(this.rollMesh);
            this.rollMesh.rotation.x = 0;
        }
        if (this.currentModelGroup) {
            this.currentModelGroup.visible = true;
        }
    }

    /**
     * Avvia la fisica a due stadi per lo swing con liana o bende (es. Wildvine, Snare-oh).
     * @param {number} [tetherColor=0x27ae60] - Colore esadecimale della liana/benda.
     */
    startSwing(tetherColor = 0x27ae60) {
        if (this.swingPhase !== 'none') return;
        this.swingPhase = 'jumping';
        this.swingTimer = 14;
        this.velocityY = 0.34;
        this.isGrounded = false;
        this.game.vfx.vineMat.color.setHex(tetherColor);
    }

    /**
     * Infligge danno al giocatore mostrando il numero fluttuante.
     * @param {number} amount - Quantità di danno subito.
     * @returns {boolean} True solo se Ben è stato sconfitto (Game Over).
     */
    takeDamage(amount) {
        if (this.invulnFrames > 0 || amount <= 0 || this.isTransitioning) return false;

        if (this.damageReduction > 0) {
            amount = Math.max(1, Math.round(amount * (1 - this.damageReduction)));
        }

        this.hp = Math.max(0, this.hp - amount);
        this.invulnFrames = 32;
        this.game.vfx.spawnDamageNumber(this.activeMesh.position, amount, '#ff4757');
        this._syncHealthUI();

        if (this.hp <= 0) {
            if (this.activeAlien) {
                this.revertToBen(false, true);
                return false;
            }
            return true;
        }
        return false;
    }

    /**
     * Avvia la sequenza animata di trasformazione con freeze e bolla nera dal contorno verde.
     * @param {Object} alien - Oggetto configurazione dell'alieno scelto.
     */
    transform(alien) {
        if (!alien || this.isTransitioning) return;

        if (!this.game || !this.game.pauseManager) {
            this._completeTransform(alien);
            return;
        }

        const currentH = (this.activeAlien && this.activeAlien.scale) ? this.activeAlien.scale[1] : 1.8;
        const targetH = (alien.scale && alien.scale[1]) ? alien.scale[1] : 2.0;
        const flashRadius = Math.max(1.8, Math.max(currentH, targetH) * 0.55);
        const totalFreezeFrames = 84; // 1.4 secondi a 60 FPS
        let elapsed = 0;
        let swapped = false;

        this.isTransitioning = true;
        this.game.events.emit('omnitrix:warningBlink', { intensity: 0 });

        this._transitionTick = () => {
            elapsed++;
            const progress = elapsed / totalFreezeFrames;
            this.game.vfx.updateTransformBubble(this.activeMesh.position, progress, flashRadius, 0x2ecc71);

            if (!swapped && progress >= 0.5) {
                swapped = true;
                this._completeTransform(alien);
            }
        };

        this.game.pauseManager.triggerFreeze(totalFreezeFrames, () => {
            this.isTransitioning = false;
            this._transitionTick = null;
            this.game.vfx.updateTransformBubble(this.activeMesh.position, 0, flashRadius, 0x2ecc71);
            if (!swapped) {
                this._completeTransform(alien);
            }
        });
    }

    /**
     * Applica effettivamente il modello, gli HP e le abilità dell'alieno selezionato.
     * @param {Object} alien
     */
    _completeTransform(alien) {
        if (this.activeHandler && this.activeHandler.onRevert) {
            this.activeHandler.onRevert(this);
        }

        this._cleanupRollState();
        this.activeAlien = alien;
        this.activeHandler = this.game.abilities.get(alien.id) || this.benHandler;
        this.alienTimer = MAX_ALIEN_DURATION;
        this._blinkPhase = 0;
        this.speed = alien.speed;
        this.isIntangible = false;
        this.isMovementLocked = false;
        this.swingPhase = 'none';

        this.maxHp = alien.maxHp || 5000;
        this.hp = this.maxHp;

        this._setVisualModel(alien);
        this._syncHealthUI();

        if (this.activeHandler && this.activeHandler.onTransform) {
            this.activeHandler.onTransform(this);
        }

        const handler = this.currentAbilityHandler;
        const dynamicDesc = (handler && typeof handler.getSummaryText === 'function')
            ? handler.getSummaryText()
            : alien.desc;

        const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
        this.game.events.emit('player:transformed', {
            name: alien.name,
            color: hexColor,
            desc: dynamicDesc
        });
        this.game.events.emit('player:extraStatus', '');

        if (handler && typeof handler.getCooldownState === 'function') {
            this.game.events.emit('abilities:updated', handler.getCooldownState(false));
        }
    }

    /**
     * Avvia la detrasformazione: se animated=true, blocca il gioco per ~1.4s
     * coprendo il personaggio con la bolla nera dal contorno rosso prima di tornare Ben 10.
     * @param {boolean} [earlyRevert=false]
     * @param {boolean} [animated=true]
     */
    revertToBen(earlyRevert = false, animated = true) {
        if (!this.activeAlien || this.isTransitioning) return;

        this.game.events.emit('omnitrix:warningBlink', { intensity: 0 });

        if (!animated || !this.game || !this.game.pauseManager) {
            this._completeRevertToBen(earlyRevert);
            return;
        }

        const alienScaleH = (this.activeAlien.scale && this.activeAlien.scale[1]) || 2.0;
        const flashRadius = Math.max(1.8, alienScaleH * 0.55);
        const totalFreezeFrames = 84; // 1.4 secondi a 60 FPS
        let elapsed = 0;
        let swapped = false;

        this.isTransitioning = true;
        this._transitionTick = () => {
            elapsed++;
            const progress = elapsed / totalFreezeFrames;
            this.game.vfx.updateTransformBubble(this.activeMesh.position, progress, flashRadius, 0xff2a2a);

            if (!swapped && progress >= 0.5) {
                swapped = true;
                this._completeRevertToBen(earlyRevert);
            }
        };

        this.game.pauseManager.triggerFreeze(totalFreezeFrames, () => {
            this.isTransitioning = false;
            this._transitionTick = null;
            this.game.vfx.updateTransformBubble(this.activeMesh.position, 0, flashRadius, 0xff2a2a);
            if (!swapped) {
                this._completeRevertToBen(earlyRevert);
            }
        });
    }

    /**
     * Esegue il cambio effettivo del modello, delle statistiche e del cooldown verso Ben 10.
     * @param {boolean} [earlyRevert=false]
     */
    _completeRevertToBen(earlyRevert = false) {
        const remainingRatio = Math.max(0, this.alienTimer / MAX_ALIEN_DURATION);
        this.cooldown = earlyRevert
            ? Math.max(60, Math.round(MAX_COOLDOWN * (1 - remainingRatio)))
            : MAX_COOLDOWN;

        if (this.activeHandler && this.activeHandler.onRevert) {
            this.activeHandler.onRevert(this);
        }

        this._cleanupRollState();
        this.activeAlien = null;
        this.activeHandler = null;
        this.alienTimer = 0;
        this._blinkPhase = 0;
        this.speed = BEN_CONFIG.speed;
        this.swingPhase = 'none';
        if (this.game.vfx.vineLine) {
            this.game.vfx.vineLine.visible = false;
        }
        this.isIntangible = false;
        this.isMovementLocked = false;
        this.root.visible = true;

        this.maxHp = BEN_CONFIG.maxHp;
        this.hp = BEN_CONFIG.maxHp;

        this._setVisualModel(BEN_CONFIG);
        this._syncHealthUI();

        const benSummary = (this.benHandler && typeof this.benHandler.getSummaryText === 'function')
            ? this.benHandler.getSummaryText()
            : BEN_CONFIG.desc;

        this.game.events.emit('player:reverted', { desc: benSummary });
        this.game.events.emit('player:extraStatus', '');

        if (this.benHandler && typeof this.benHandler.getCooldownState === 'function') {
            this.game.events.emit('abilities:updated', this.benHandler.getCooldownState(true));
        }
    }

    /**
     * Ripristina completamente Ben al respawn (posizione, HP massimi, stato e modello).
     */
    reset() {
        if (this.activeHandler && this.activeHandler.onRevert) {
            this.activeHandler.onRevert(this);
        }
        this._cleanupRollState();
        this.activeAlien = null;
        this.activeHandler = null;
        this.alienTimer = 0;
        this.cooldown = 0;
        this.invulnFrames = 0;
        this.isTransitioning = false;
        this._transitionTick = null;
        this._blinkPhase = 0;
        this.speed = BEN_CONFIG.speed;
        this.velocityY = 0;
        this.isGrounded = true;
        this.swingPhase = 'none';
        if (this.game.vfx.vineLine) {
            this.game.vfx.vineLine.visible = false;
        }
        this.isIntangible = false;
        this.isMovementLocked = false;
        this.root.visible = true;
        this.position.set(0, 0, 0);

        this.maxHp = BEN_CONFIG.maxHp;
        this.hp = BEN_CONFIG.maxHp;

        this._setVisualModel(BEN_CONFIG);
        this._syncHealthUI();
        this.game.events.emit('omnitrix:warningBlink', { intensity: 0 });

        const benSummary = (this.benHandler && typeof this.benHandler.getSummaryText === 'function')
            ? this.benHandler.getSummaryText()
            : BEN_CONFIG.desc;

        this.game.events.emit('player:reverted', { desc: benSummary });
        this.game.events.emit('player:extraStatus', '');

        if (this.benHandler && typeof this.benHandler.getCooldownState === 'function') {
            this.game.events.emit('abilities:updated', this.benHandler.getCooldownState(true));
        }
    }

    /**
     * Esegue l'attacco primario rapido (Tap E / Click sinistro).
     */
    triggerPrimarySemicircle() {
        if (this.disablePrimaryDuringShift) return;
        const handler = this.currentAbilityHandler;
        if (handler && !handler.canUse('primary')) return;

        const cfg = this.activeAlien || BEN_CONFIG;
        const upg = this.game.abilities.get('upgrade');
        const possessed = upg ? upg.possessed : null;

        const effectiveRange = possessed ? (possessed.size + 2.2) : cfg.primaryRange;
        const color = cfg.primaryColor || 0xf1c40f;
        const activeM = this.activeMesh;

        this.game.vfx.showSemiRing(activeM.position, activeM.rotation.y, effectiveRange, color);

        const forward = this.getForwardVector();
        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const toEnemy = new THREE.Vector3().subVectors(this.game.enemies[i].mesh.position, activeM.position);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist <= effectiveRange && (dist < 0.01 || forward.dot(toEnemy.normalize()) >= -0.1)) {
                this.game.damageEnemy(i, cfg.primaryDmg, 1.6, activeM.position);
            }
        }

        if (this.activeHandler && this.activeHandler.onPrimary) {
            this.activeHandler.onPrimary(this, cfg.primaryDmg, cfg.primaryRange, forward);
        }

        if (handler) handler.startCooldown('primary');
    }

    /**
     * Esegue l'attacco caricato (Hold E): onda d'urto rotante a 360° o effetto personalizzato dell'eroe.
     */
    triggerHoldPrimarySpin() {
        const cfg = this.activeAlien || BEN_CONFIG;
        const upg = this.game.abilities.get('upgrade');
        const possessed = upg ? upg.possessed : null;

        const effectiveRange = possessed ? (possessed.size + 3.0) : cfg.spinRange;
        const color = cfg.primaryColor || 0xf1c40f;
        const activeM = this.activeMesh;

        if (cfg.spinAnim && !possessed) {
            this.spinVisualFrames = 18;
        }

        this.game.vfx.showSpinRing(activeM.position, effectiveRange, color, 18);

        for (let i = this.game.enemies.length - 1; i >= 0; i--) {
            const dist = activeM.position.distanceTo(this.game.enemies[i].mesh.position);
            if (dist <= effectiveRange) {
                this.game.damageEnemy(i, cfg.spinDmg, 2.2, activeM.position);
            }
        }

        if (this.activeHandler && this.activeHandler.onHoldPrimary) {
            this.activeHandler.onHoldPrimary(this, cfg.spinDmg, cfg.spinRange);
        }
    }

    /**
     * Attiva il potere secondario unico dell'alieno (tasto F o Click destro) delegando all'handler.
     */
    triggerSecondary() {
        if (!this.activeAlien) {
            this.triggerPrimarySemicircle();
            return;
        }

        const handler = this.currentAbilityHandler;
        if (!handler || !handler.canUse('secondary')) return;

        if (handler.onSecondary) {
            handler.onSecondary(this);
        }
        // Avvia il cooldown solo se l'abilità non si è messa in modalità "active" (es. hold)
        if (!handler.activeSlots.secondary) {
            handler.startCooldown('secondary');
        }
    }

    /**
     * Gestisce la pressione di SPACE per far saltare il personaggio quando è a terra.
     */
    handleJumpPress() {
        const upg = this.game.abilities.get('upgrade');
        if (this.isGrounded && !(upg && upg.possessed) && this.swingPhase === 'none' && !this.isMovementLocked) {
            this.velocityY = 0.28;
            this.isGrounded = false;
        }
    }

    /**
     * Attiva la mossa speciale legata al tasto SHIFT delegando all'handler dell'alieno attivo.
     */
    handleShiftPress() {
        if (!this.activeAlien) return;

        const handler = this.currentAbilityHandler;
        if (!handler || !handler.canUse('shift')) return;

        if (handler.onShiftPress) {
            handler.onShiftPress(this);
        }
        // Se onShiftPress non ha attivato una fase hold (come Ghostfreak/Cannonbolt), avvia subito il cooldown
        if (!handler.activeSlots.shift) {
            handler.startCooldown('shift');
        }
    }

    /**
     * Termina le abilità sostenute su SHIFT al rilascio del tasto delegando all'handler attivo.
     */
    handleShiftRelease() {
        if (!this.activeAlien) return;
        if (this.activeHandler && this.activeHandler.onShiftRelease) {
            this.activeHandler.onShiftRelease(this);
        }
    }

    /**
     * Modifica la trasparenza di tutte le mesh che compongono il modello attuale.
     */
    _setModelOpacity(opacity) {
        const isTransparent = opacity < 1.0;
        const applyToMaterial = (mat) => {
            if (!mat) return;
            mat.transparent = isTransparent;
            mat.opacity = opacity;
            mat.depthWrite = !isTransparent;
            mat.needsUpdate = true;
        };

        this.currentModelGroup.traverse((child) => {
            if (child.isMesh && child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(applyToMaterial);
                } else {
                    applyToMaterial(child.material);
                }
            }
        });
    }

    /**
     * Aggiorna il timer dell'Omnitrix e fa lampeggiare il bordo dello schermo sempre più velocemente
     * negli ultimi 4 secondi senza toccare il modello 3D e senza rallentare il gioco.
     */
    _updateOmnitrixTimer() {
        if (this.activeAlien) {
            this.alienTimer--;

            const warningWindow = 240; // Ultimi 4 secondi a 60 FPS
            if (this.alienTimer <= warningWindow && this.alienTimer > 0) {
                const urgency = 1 - (this.alienTimer / warningWindow);
                const blinkSpeed = 0.14 + Math.pow(urgency, 2.2) * 1.15;
                this._blinkPhase = (this._blinkPhase || 0) + blinkSpeed;

                const intensity = Math.max(0, Math.sin(this._blinkPhase));
                this.game.events.emit('omnitrix:warningBlink', { intensity });
            } else {
                this._blinkPhase = 0;
                this.game.events.emit('omnitrix:warningBlink', { intensity: 0 });
            }

            this.game.events.emit('omnitrix:updated', {
                state: 'active',
                seconds: Math.ceil(this.alienTimer / 60),
                remainingFrames: this.alienTimer,
                maxFrames: MAX_ALIEN_DURATION
            });

            if (this.alienTimer <= 0) {
                this.revertToBen(false, true);
            }
        } else if (this.cooldown > 0) {
            this.cooldown--;
            this.game.events.emit('omnitrix:warningBlink', { intensity: 0 });
            this.game.events.emit('omnitrix:updated', {
                state: 'cooldown',
                seconds: Math.ceil(this.cooldown / 60)
            });
        } else {
            this.game.events.emit('omnitrix:warningBlink', { intensity: 0 });
            this.game.events.emit('omnitrix:updated', {
                state: 'ready',
                seconds: 0
            });
        }
    }

    /**
     * Aggiorna rotazione verso il mouse, movimento WASD relativo alla direzione di mira,
     * fisica verticale, abilità attive, invulnerabilità e timer dell'Omnitrix.
     * @param {InputManager} input
     */
    update(input) {
        const activeM = this.activeMesh;
        if (this.invulnFrames > 0) this.invulnFrames--;

        // 1. Caricamento progressivo dell'attacco Hold-E
        if (input.primaryHeld && !input.primaryHoldTriggered) {
            input.primaryHoldFrames++;
            const progress = Math.min(1, input.primaryHoldFrames / HOLD_THRESHOLD);
            this.game.vfx.updateChargeRing(activeM.position, progress, true);

            if (input.primaryHoldFrames >= HOLD_THRESHOLD) {
                input.primaryHoldTriggered = true;
                this.game.vfx.updateChargeRing(activeM.position, 0, false);
                this.triggerHoldPrimarySpin();
            }
        } else {
            this.game.vfx.updateChargeRing(activeM.position, 0, false);
        }

        // 2. Rotazione del personaggio verso il cursore del mouse
        if (this.spinVisualFrames > 0) {
            this.spinVisualFrames--;
            this.root.rotation.y += 0.55;
        } else if (input.hasMouseMoved && this.swingPhase !== 'swinging' && !this.isMovementLocked) {
            const aimWorld = this.game.sceneManager.getMouseWorldPoint(input.mouseNDC, activeM.position.y);
            if (aimWorld) {
                const dx = aimWorld.x - activeM.position.x;
                const dz = aimWorld.z - activeM.position.z;
                if (dx * dx + dz * dz > 0.01) {
                    activeM.rotation.y = Math.atan2(dx, dz);
                }
            }
        }

        // 3. Movimento WASD relativo a dove guarda il mouse
        const move = input.getMovementVector();
        const currentSpeed = this.isRolling ? 0.36 : this.speed;

        if (this.swingPhase !== 'swinging' && !this.isRolling && !this.isMovementLocked) {
            if (move.x !== 0 || move.z !== 0) {
                const forward = this.getForwardVector();
                const right = new THREE.Vector3(-forward.z, 0, forward.x);

                const moveDir = new THREE.Vector3();
                moveDir.addScaledVector(forward, -move.z);
                moveDir.addScaledVector(right, move.x);

                if (moveDir.lengthSq() > 0.0001) {
                    moveDir.normalize();
                    activeM.position.addScaledVector(moveDir, currentSpeed);
                }

                if (this.isRolling && this.rollMesh) {
                    this.rollMesh.rotation.x += 0.25;
                }
            }
        }

        // 4. Fisica a due stadi per lo swing di Wildvine e Snare-oh
        if (this.swingPhase === 'jumping') {
            this.swingTimer--;
            this.position.y += this.velocityY;
            this.velocityY -= 0.012;

            if (this.swingTimer <= 0) {
                this.swingPhase = 'swinging';
                this.swingTimer = 34;
                const forward = this.getForwardVector();
                this.swingDir.copy(forward);
                this.swingAnchor.set(
                    this.position.x + forward.x * 5.5,
                    14.5,
                    this.position.z + forward.z * 5.5
                );
                this.swingRadius = this.position.distanceTo(this.swingAnchor);
                this.game.vfx.vineLine.visible = true;
            }
        } else if (this.swingPhase === 'swinging') {
            this.swingTimer--;
            this.position.addScaledVector(this.swingDir, 0.36);
            const offset = new THREE.Vector3().subVectors(this.position, this.swingAnchor);
            offset.normalize().multiplyScalar(this.swingRadius);
            this.position.copy(this.swingAnchor).add(offset);

            const posAttr = this.game.vfx.vineLine.geometry.attributes.position;
            posAttr.setXYZ(0, this.position.x, this.position.y + 1.2, this.position.z);
            posAttr.setXYZ(1, this.swingAnchor.x, this.swingAnchor.y, this.swingAnchor.z);
            posAttr.needsUpdate = true;

            if (this.swingTimer <= 0) {
                this.swingPhase = 'none';
                this.game.vfx.vineLine.visible = false;
                this.velocityY = 0.14;
                this.isGrounded = false;
            }
        }

        // 5. Fisica verticale standard (Salto, gravità e volo continuo con SPACE)
        const upg = this.game.abilities.get('upgrade');
        const possessed = upg ? upg.possessed : null;

        if (!possessed && this.swingPhase === 'none') {
            const canFly = this.activeAlien && this.activeAlien.canFly;
            if (canFly && input.isSpaceHeld()) {
                this.isGrounded = false;
                this.velocityY = Math.min(this.velocityY + 0.025, 0.22);
                this.position.y += this.velocityY;
                this.position.y = Math.min(this.position.y, 9.0);
            } else if (!this.isGrounded) {
                this.position.y += this.velocityY;
                this.velocityY -= canFly ? 0.008 : 0.015;
                if (this.position.y <= 0) {
                    this.position.y = 0;
                    this.velocityY = 0;
                    this.isGrounded = true;
                }
            } else {
                this.position.y = 0;
            }
        } else if (possessed) {
            activeM.position.y = possessed.size / 2;
            this.position.set(activeM.position.x, 0, activeM.position.z);
        }

        // 6. Mantiene il giocatore dentro i confini [-24, 24] dell'arena
        activeM.position.x = THREE.MathUtils.clamp(activeM.position.x, -24, 24);
        activeM.position.z = THREE.MathUtils.clamp(activeM.position.z, -24, 24);

        const handler = this.currentAbilityHandler;
        if (handler && typeof handler.onUpdate === 'function') {
            handler.onUpdate(this, input);
        }

        // Invia all'HUD in basso a destra nome mossa e cooldown di LMB, RMB e SHIFT
        if (handler && typeof handler.getCooldownState === 'function') {
            this.game.events.emit('abilities:updated', handler.getCooldownState(!this.activeAlien));
        }

        if (this.rollHitCooldown > 0) this.rollHitCooldown--;

        // 7. Aggiorna timer Omnitrix, lampeggiamento bordo schermo e cooldown
        this._updateOmnitrixTimer();
    }
}