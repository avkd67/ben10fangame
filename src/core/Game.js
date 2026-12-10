/**
 * FILE: src/core/Game.js
 * SCOPO: Orchestratore centrale del gioco. Inizializza e collega tutti i sottosistemi
 * (Scena, Input, Modelli, VFX, Abilità, Giocatore, Ondate, UI, PauseManager), gestisce le collisioni,
 * applica i danni mostrando i numeri flottanti e gestisce il game loop principale.
 */
import { EventBus } from './EventBus.js';
import { SceneManager } from './SceneManager.js';
import { InputManager } from './InputManager.js';
import { ModelFactory } from '../factories/ModelFactory.js';
import { VFXFactory } from '../factories/VFXFactory.js';
import { AbilityRegistry } from '../abilities/AbilityRegistry.js';
import { Player } from '../entities/Player.js';
import { Projectile } from '../entities/Projectile.js';
import { HazardZone } from '../entities/HazardZone.js';
import { WaveManager } from '../systems/WaveManager.js';
import { UIManager } from '../ui/UIManager.js';
import { PauseManager } from './PauseManager.js';

export class Game {
    /**
     * Istanzia tutti i sottosistemi del motore di gioco e collega i comandi di input.
     */
    constructor() {
        // Bus eventi centrale per la comunicazione disaccoppiata
        this.events = new EventBus();
        // Gestore scena 3D, luci, camera e renderer
        this.sceneManager = new SceneManager();
        // Scorciatoia diretta alla scena Three.js
        this.scene = this.sceneManager.scene;

        // Gestore tastiera e mouse
        this.input = new InputManager(this.sceneManager.renderer.domElement, this.events);
        // Factory per caricamento .glb e modelli fallback
        this.modelFactory = new ModelFactory();
        // Factory per effetti visivi, barre HP 3D e numeri di danno
        this.vfx = new VFXFactory(this.scene);
        // Registro delle abilità speciali degli alieni
        this.abilities = new AbilityRegistry(this);
        // Entità controllata dal giocatore
        this.player = new Player(this);

        // Lista dei nemici e boss attivi nell'arena
        this.enemies = [];
        // Lista dei proiettili in volo (sia alleati che nemici)
        this.projectiles = [];
        // Lista delle zone ad area attive sul terreno
        this.hazardZones = [];
        // Punteggio accumulato nella partita corrente
        this.score = 0;

        // Stato globale dell'applicazione ('MENU' | 'PLAYING') e modalità attiva
        this.gameState = 'MENU';
        this.currentMode = null;

        // Gestore dell'interfaccia utente
        this.ui = new UIManager(this.events, this.input, {
            onSelectAlien: (alien) => this.player.transform(alien),
            onStartMode: (mode) => this.startMode(mode),
            onReturnToMenu: () => this.returnToMenu()
        });

        // Gestore delle ondate di nemici e spawn dei Boss
        this.waveManager = new WaveManager(this);

        // Gestore pausa manuale (ESC) e freeze per trasformazione/detrasformazione
        this.pauseManager = new PauseManager(this.events, this);

        this._bindGameplayInputs();

        // Nascondi il player finché non inizia una partita dal Menù Principale
        this.player.root.visible = false;

        this.ui = new UIManager(this.events, this.input, {
            abilities: this.abilities,
            onSelectAlien: (alien) => this.player.transform(alien),
            onStartMode: (mode) => this.startMode(mode),
            onReturnToMenu: () => this.returnToMenu()
        });
    }

    /**
     * Verifica se il giocatore può eseguire azioni in questo frame.
     * @returns {boolean}
     */
    _canAct() {
        if (this.gameState !== 'PLAYING') return false;
        return !this.input.menuOpen &&
            !this.pauseManager.isFrozen &&
            !this.player.isTransitioning;
    }

    /**
     * Rimuove dall'arena tutti i nemici, proiettili e zone di pericolo attive.
     */
    clearEntities() {
        this.enemies.forEach(e => e.destroy());
        this.enemies = [];
        this.projectiles.forEach(p => p.destroy());
        this.projectiles = [];
        this.hazardZones.forEach(h => h.destroy());
        this.hazardZones = [];
    }

    /**
     * Avvia una modalità dal Menù Principale o da "Try Again" ('infinite', 'story', ecc.).
     * @param {string} mode - Identificativo modalità.
     */
    startMode(mode = 'infinite') {
        this.currentMode = mode;
        this.gameState = 'PLAYING';
        this.input.gameplayActive = true;
        this.input.menuOpen = false;
        this.input.resetAll();

        if (this.pauseManager.isManualPaused) {
            this.pauseManager.toggleManualPause(false);
        }

        this.clearEntities();

        this.score = 0;
        this.events.emit('score:changed', 0);

        this.player.root.visible = true;
        this.player.reset();

        if (mode === 'infinite') {
            this.waveManager.reset();
        } else if (mode === 'story') {
            // Qui in futuro inizializzerai StoryManager / capitolo 1
        }
    }

    /**
     * Riporta il gioco al Menù Principale ripulendo nemici, proiettili e stato di pausa.
     */
    returnToMenu() {
        this.gameState = 'MENU';
        this.currentMode = null;
        this.input.gameplayActive = false;
        this.input.menuOpen = false;
        this.input.resetAll();

        if (this.pauseManager.isManualPaused) {
            this.pauseManager.toggleManualPause(false);
        }

        this.clearEntities();
        this.player.reset();
        this.player.root.visible = false;
        this.waveManager.reset();
    }

    /**
     * Collega gli eventi emessi da InputManager e UIManager alle azioni del giocatore.
     */
    _bindGameplayInputs() {
        this.events.on('input:omnitrix', () => {
            if (this.gameState !== 'PLAYING' || !this.input.gameplayActive) return;
            if (this.pauseManager.isFrozen || this.player.isTransitioning) return;
            if (this.player.activeAlien) {
                this.player.revertToBen(true, true);
            } else if (this.player.cooldown <= 0) {
                this.ui.toggleMenu(true);
            }
        });

        this.events.on('input:primaryTap', () => {
            if (this._canAct()) this.player.triggerPrimarySemicircle();
        });
        this.events.on('input:secondaryPress', () => {
            if (this._canAct()) this.player.triggerSecondary();
        });
        this.events.on('input:jumpPress', () => {
            if (this._canAct()) this.player.handleJumpPress();
        });
        this.events.on('input:shiftPress', () => {
            if (this._canAct()) this.player.handleShiftPress();
        });
        this.events.on('input:shiftRelease', () => {
            if (!this.pauseManager.isFrozen) this.player.handleShiftRelease();
        });

        this.events.on('input:blur', () => {
            const gf = this.abilities.get('ghostfreak'); if (gf) gf.releasePhase(this.player);
            if (this.player.isRolling) this.player.handleShiftRelease();
        });

        // Riprende la partita cliccando CONTINUE o sullo schermo nella schermata PAUSED
        this.events.on('ui:requestResume', () => {
            if (this.pauseManager.isManualPaused) {
                this.pauseManager.toggleManualPause(false);
            }
        });

        // Trasformazione rapida con tasti 1-9, 0 (consentita SOLO in forma umana e a cooldown 0)
        this.events.on('input:quickSlot', (slotIndex) => {
            if (!this._canAct()) return;
            if (this.player.activeAlien || this.player.cooldown > 0) return;

            const favAlien = this.ui.getFavoriteAlien(slotIndex);
            if (favAlien) {
                this.player.transform(favAlien);
            }
        });
    }

    /**
     * Incrementa il punteggio del giocatore e notifica l'HUD.
     * @param {number} points - Punti da aggiungere.
     */
    addScore(points) {
        this.score += points;
        this.events.emit('score:changed', this.score);
    }

    /**
     * Crea e registra un nuovo proiettile nella partita.
     * @param {Object} config - Parametri del proiettile.
     */
    spawnProjectile(config) {
        this.projectiles.push(new Projectile(this.scene, config));
    }

    /**
     * Crea e registra una nuova zona ad area persistente sul terreno.
     * @param {Object} config - Parametri della zona.
     */
    spawnHazardZone(config) {
        this.hazardZones.push(new HazardZone(this.scene, this.vfx, config));
    }

    /**
     * Applica danno e spinta a un nemico, mostra il numero di danno sul punto d'impatto
     * e rimuove il nemico se i suoi HP scendono a 0.
     * @param {number} index - Indice del nemico nell'array this.enemies.
     * @param {number} dmg - Quantità di danno.
     * @param {number} knockback - Intensità del rinculo.
     * @param {THREE.Vector3|null} customSourcePos - Origine personalizzata della spinta.
     */
    damageEnemy(index, dmg, knockback, customSourcePos = null) {
        const enemy = this.enemies[index];
        if (!enemy) return;

        if (dmg > 0) {
            const colorCss = dmg >= 2000 ? '#ff6b6b' : (dmg >= 1000 ? '#f1c40f' : '#ffffff');
            this.vfx.spawnDamageNumber(enemy.mesh.position, dmg, colorCss);
        }

        const sourcePos = customSourcePos || this.player.activeMesh.position;
        const dead = enemy.takeDamage(dmg, sourcePos, knockback);

        if (dead) {
            this.addScore(enemy.scoreValue);
            enemy.destroy();
            this.enemies.splice(index, 1);
        }
    }

    /**
     * Applica un colpo al giocatore: se è un alieno e muore si detrasforma;
     * se Ben muore pulisce l'arena e mostra la schermata "YOU LOSE".
     * @param {number} amount - Quantità di danno subito dal giocatore.
     */
    handlePlayerHit(amount = 250) {
        const benDefeated = this.player.takeDamage(amount);
        if (!benDefeated) return;

        this.input.gameplayActive = false;
        this.input.resetAll();
        this.clearEntities();

        this.pauseManager.toggleManualPause(true);
        this.events.emit('game:over', {
            score: this.score,
            wave: this.waveManager ? this.waveManager.wave : 1
        });
    }

    /**
     * Avvia il ciclo di aggiornamento e rendering a 60 FPS tramite requestAnimationFrame.
     */
    start() {
        const loop = () => {
            requestAnimationFrame(loop);
            this._update();
            this.sceneManager.render();
        };
        loop();
    }

    /**
     * Esegue un singolo passo logico di simulazione: giocatore, VFX, zone, proiettili, nemici e collisioni.
     */
    _update() {
        // 0. Se siamo nel Menù Principale, anima solo la telecamera scenografica sull'arena
        if (this.gameState === 'MENU') {
            const t = performance.now() * 0.00025;
            this.sceneManager.camera.position.set(
                Math.sin(t) * 26,
                16,
                Math.cos(t) * 26
            );
            this.sceneManager.camera.lookAt(0, 1, 0);
            return;
        }

        // Se il menu di scelta alieni è aperto, non aggiornare la simulazione
        if (this.input.menuOpen) return;

        // Se è in corso una trasformazione/detrasformazione, anima la bolla nera con contorno verde/rosso
        if (this.player.isTransitioning && typeof this.player._transitionTick === 'function') {
            this.player._transitionTick();
        }

        // Se il gioco è in pausa (ESC) o congelato (trasformazione/detrasformazione), ferma tutta la simulazione
        if (this.pauseManager.update()) return;

        // 1. Aggiorna giocatore, effetti visivi e posizione camera
        this.player.update(this.input);
        const activeM = this.player.activeMesh;
        this.vfx.update(activeM.position, activeM.rotation.y);
        const activeAlienId = this.player.activeAlien ? this.player.activeAlien.id : null;
        this.sceneManager.updateCamera(activeM.position, activeAlienId);

        // 2. Aggiorna zone di pericolo sul terreno
        for (let i = this.hazardZones.length - 1; i >= 0; i--) {
            const hz = this.hazardZones[i];
            hz.update(this);
            if (hz.isExpired()) {
                hz.destroy();
                this.hazardZones.splice(i, 1);
            }
        }

        // 3. Aggiorna proiettili e verifica impatti con nemici o giocatore
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.update();

            let hit = false;
            if (p.fromEnemy) {
                if (!this.player.isIntangible && !this.player.isRolling) {
                    if (p.mesh.position.distanceTo(activeM.position) < p.hitRadius) {
                        this.handlePlayerHit(p.dmg);
                        hit = true;
                    }
                }
            } else {
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const targetPos = this.enemies[j].mesh.position.clone();
                    targetPos.y += 0.9;
                    if (p.mesh.position.distanceTo(targetPos) < p.hitRadius) {
                        if (p.rootFrames > 0 && this.enemies[j] && this.enemies[j].applyRoot) {
                            this.enemies[j].applyRoot(p.rootFrames);
                        }
                        this.damageEnemy(j, p.dmg, p.isBoulder ? 2.6 : 1.2, p.mesh.position);
                        hit = true;
                        break;
                    }
                }
            }

            if (hit || p.isExpired()) {
                p.destroy();
                this.projectiles.splice(i, 1);
            }
        }

        // 4. Aggiorna progressione della modalità attiva (Infinite Wave / futura Story Mode)
        if (this.currentMode === 'infinite') {
            this.waveManager.update();
        } else if (this.currentMode === 'story' && this.storyManager) {
            this.storyManager.update();
        }

        // 5. Aggiorna intelligenza artificiale dei nemici e collisioni corpo a corpo
        const isXLR8 = this.player.activeAlien && this.player.activeAlien.id === 'xlr8';
        const enemySpeedMultiplier = isXLR8 ? 0.22 : 1.0;

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            const dist = enemy.update(this, enemySpeedMultiplier);

            const upg = this.abilities.get('upgrade');
            const possessed = upg ? upg.possessed : null;
            const hitDist = enemy.isBoss
                ? (enemy.config.scale[0] * 0.55 + 0.8)
                : (possessed ? (possessed.size * 0.6 + 0.6) : 1.15);

            if (dist < hitDist) {
                if (this.player.isRolling) {
                    if (this.player.rollHitCooldown <= 0) {
                        const rollDmg = (this.player.activeAlien && this.player.activeAlien.shiftDmg) ? this.player.activeAlien.shiftDmg : 1000;
                        this.damageEnemy(i, rollDmg, 2.5);
                        this.player.rollHitCooldown = 10;
                    }
                    continue;
                }

                if (this.player.isIntangible) continue;

                if (possessed) {
                    upg.exitPossession(this.player);
                    this.damageEnemy(i, 0, 2.5);
                    continue;
                }

                if (this.player.position.y < 1.1) {
                    this.handlePlayerHit(enemy.dmg);
                }
            }
        }
    }
}