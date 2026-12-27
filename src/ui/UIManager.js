/**
 * FILE: src/ui/UIManager.js
 * SCOPO: Gestisce tutta l'interfaccia utente 2D (Menù Principale, schermata Options per i
 * 10 alieni preferiti, HUD, barra HP, barra Boss, timer Omnitrix, lampeggiamento bordo
 * schermo negli ultimi secondi, griglia selezione alieni, menu di pausa e schermata You Lose).
 */
import { ALIENS } from '../data/aliens.js';

const FAVORITES_STORAGE_KEY = 'ben10_favorite_aliens_v1';

export class UIManager {
    /**
     * Collega i riferimenti DOM dell'HUD e registra i listener sugli eventi del gioco.
     * @param {EventBus} events - Bus eventi centrale.
     * @param {InputManager} input - Gestore input per sincronizzare menuOpen.
     * @param {Object} callbacks - Oggetto con callback { abilities, onSelectAlien, onStartMode, onReturnToMenu }.
     */
    constructor(events, input, callbacks = {}) {
        this.events = events;
        this.input = input;
        this.abilities = callbacks.abilities || null;
        this.onSelectAlien = callbacks.onSelectAlien;
        this.onStartMode = callbacks.onStartMode;
        this.onReturnToMenu = callbacks.onReturnToMenu;
        this.lastMode = 'infinite';
        this.isGameOverOpen = false;

        // Carica i 10 preferiti salvati (array di ID alieni, max 10)
        this.favoriteIds = this._loadFavorites();

        // Riferimenti Menù Principale & Options
        this.mainMenuEl = document.getElementById('main-menu');
        this.mainMenuHomeEl = document.getElementById('main-menu-home');
        this.mainMenuOptionsEl = document.getElementById('main-menu-options');
        this.modeButtonsEl = document.getElementById('mode-buttons');
        this.openOptionsBtn = document.getElementById('btn-open-options');
        this.closeOptionsBtn = document.getElementById('btn-close-options');
        this.clearFavoritesBtn = document.getElementById('btn-clear-favorites');
        this.favoritesSlotsBarEl = document.getElementById('favorites-slots-bar');
        this.optionsGridEl = document.getElementById('options-alien-grid');

        // Riferimenti agli elementi HUD esistenti nel DOM (con fallback per compatibilità)
        this.hudEl = document.getElementById('hud');
        this.controlsEl = document.getElementById('controls');
        this.formNameEl = document.getElementById('form-name');
        this.formDescEl = document.getElementById('ability-hint') || document.getElementById('form-desc');
        this.extraStatusEl = document.getElementById('extra-status');
        this.hpBarFillEl = document.getElementById('player-hp-fill') || document.getElementById('hp-bar-fill');
        this.hpTextEl = document.getElementById('player-hp-text') || document.getElementById('hp-text');
        this.waveEl = document.getElementById('wave-info') || document.getElementById('wave-count') || document.getElementById('wave-num');
        this.scoreEl = document.getElementById('score') || document.getElementById('score-count') || document.getElementById('score-num');
        this.abilityHudEl = this._createAbilityCooldownHUD();

        // Riferimenti HUD Boss
        this.bossHudEl = document.getElementById('boss-hud');
        this.bossNameEl = document.getElementById('boss-name');
        this.bossHpFillEl = document.getElementById('boss-hp-fill');
        this.bossHpTextEl = document.getElementById('boss-hp-text');

        // Elemento timer Omnitrix
        this.omnitrixEl = document.getElementById('omnitrix') || document.getElementById('omnitrix-status') || this._createOmnitrixTimerElement();

        // Griglia / menu selezione alieni
        this.menuEl = document.getElementById('omnitrix-menu') || document.getElementById('alien-menu');
        this.gridEl = document.getElementById('alien-grid');
        this.closeBtn = document.getElementById('close-menu-btn') || document.getElementById('close-omnitrix');

        // Overlay lampeggiamento rosso sul bordo dello schermo
        this.screenBlinkOverlay = this._createScreenBlinkOverlay();

        // Overlay pausa manuale (ESC) in inglese
        this.pauseOverlay = this._createPauseOverlay();

        // Overlay Game Over ("YOU LOSE")
        this.gameOverOverlay = this._createGameOverOverlay();

        this._initMainMenu();
        this._buildAlienGrid();
        this._bindEvents();
    }

    /**
     * Carica da localStorage gli ID dei 10 alieni preferiti.
     * @returns {string[]} Lista degli ID salvati (massimo 10).
     */
    _loadFavorites() {
        try {
            const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) {
                return parsed.filter(id => ALIENS.some(a => a.id === id)).slice(0, 10);
            }
        } catch (_) { /* ignora errori storage */ }
        return [];
    }

    /**
     * Salva su localStorage i preferiti correnti.
     */
    _saveFavorites() {
        try {
            localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(this.favoriteIds));
        } catch (_) { /* ignora errori storage */ }
    }

    /**
     * Restituisce l'oggetto configurazione dell'alieno assegnato allo slot 0..9 (tasti 1..0).
     * @param {number} slotIndex - Indice slot da 0 a 9.
     * @returns {Object|null} Configurazione alieno o null se vuoto.
     */
    getFavoriteAlien(slotIndex) {
        const id = this.favoriteIds[slotIndex];
        if (!id) return null;
        return ALIENS.find(a => a.id === id) || null;
    }

    /**
     * Mostra la schermata del Menù Principale e nasconde HUD e overlay di gioco.
     */
    showMainMenu() {
        this.isGameOverOpen = false;
        if (this.abilityHudEl) this.abilityHudEl.style.display = 'none';
        if (this.pauseOverlay) this.pauseOverlay.style.display = 'none';
        if (this.gameOverOverlay) this.gameOverOverlay.style.display = 'none';
        if (this.bossHudEl) this.bossHudEl.classList.add('hidden');
        if (this.hudEl) this.hudEl.classList.add('hidden');
        if (this.controlsEl) this.controlsEl.classList.add('hidden');
        if (this.menuEl) this.menuEl.style.display = 'none';
        if (this.screenBlinkOverlay) this.screenBlinkOverlay.style.opacity = '0';

        if (this.mainMenuEl) this.mainMenuEl.classList.remove('hidden');
        if (this.mainMenuOptionsEl) this.mainMenuOptionsEl.classList.add('hidden');
        if (this.mainMenuHomeEl) this.mainMenuHomeEl.classList.remove('hidden');

        if (typeof this.onReturnToMenu === 'function') {
            this.onReturnToMenu();
        }
    }

    /**
     * Collega i pulsanti del Menù Principale e della schermata Options.
     */
    _initMainMenu() {
        if (this.modeButtonsEl) {
            this.modeButtonsEl.querySelectorAll('[data-mode]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const mode = btn.getAttribute('data-mode') || 'infinite';
                    this.lastMode = mode;
                    this.isGameOverOpen = false;
                    if (this.mainMenuEl) this.mainMenuEl.classList.add('hidden');
                    if (this.hudEl) this.hudEl.classList.remove('hidden');
                    if (this.controlsEl) this.controlsEl.classList.remove('hidden');
                    if (this.abilityHudEl) this.abilityHudEl.style.display = 'flex';
                    if (typeof this.onStartMode === 'function') {
                        this.onStartMode(mode);
                    }
                });
            });
        }

        if (this.openOptionsBtn) {
            this.openOptionsBtn.addEventListener('click', () => {
                this.mainMenuHomeEl.classList.add('hidden');
                this.mainMenuOptionsEl.classList.remove('hidden');
                this._renderOptionsPanel();
            });
        }

        if (this.closeOptionsBtn) {
            this.closeOptionsBtn.addEventListener('click', () => {
                this._saveFavorites();
                this.mainMenuOptionsEl.classList.add('hidden');
                this.mainMenuHomeEl.classList.remove('hidden');
            });
        }

        if (this.clearFavoritesBtn) {
            this.clearFavoritesBtn.addEventListener('click', () => {
                this.favoriteIds = [];
                this._saveFavorites();
                this._renderOptionsPanel();
            });
        }
    }

    /**
     * Disegna la barra dei 10 slot (1-9, 0) e la griglia cliccabile per scegliere i preferiti.
     */
    _renderOptionsPanel() {
        if (this.favoritesSlotsBarEl) {
            this.favoritesSlotsBarEl.innerHTML = '';
            for (let i = 0; i < 10; i++) {
                const keyLabel = i === 9 ? '0' : `${i + 1}`;
                const alien = this.getFavoriteAlien(i);
                const pill = document.createElement('div');
                pill.className = 'fav-slot-pill' + (alien ? ' filled' : '');
                if (alien) {
                    const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
                    pill.style.borderColor = hexColor;
                    pill.innerText = `[${keyLabel}] ${alien.name}`;
                } else {
                    pill.innerText = `[${keyLabel}] Empty`;
                }
                this.favoritesSlotsBarEl.appendChild(pill);
            }
        }

        if (!this.optionsGridEl) return;
        this.optionsGridEl.innerHTML = '';

        ALIENS.forEach((alien, idx) => {
            const favIndex = this.favoriteIds.indexOf(alien.id);
            const isFav = favIndex !== -1;
            const keyNum = favIndex === 9 ? 0 : favIndex + 1;

            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'alien-card' + (isFav ? ' is-favorite' : '');
            const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
            card.style.borderColor = hexColor;

            const handler = this.abilities ? this.abilities.get(alien.id) : null;
            const abilitySummary = (handler && typeof handler.getSummaryText === 'function')
                ? handler.getSummaryText()
                : alien.desc;

            card.innerHTML = `
                ${isFav ? `<span class="fav-badge">KEY ${keyNum}</span>` : ''}
                <div class="alien-dot" style="background: ${hexColor}; box-shadow: 0 0 10px ${hexColor};"></div>
                <strong style="color: ${hexColor}">${idx + 1}. ${alien.name}</strong>
                <p style="color: #dcdde1;">${abilitySummary}</p>
            `;

            card.addEventListener('click', () => {
                if (isFav) {
                    this.favoriteIds.splice(favIndex, 1);
                } else if (this.favoriteIds.length < 10) {
                    this.favoriteIds.push(alien.id);
                }
                this._saveFavorites();
                this._renderOptionsPanel();
            });

            this.optionsGridEl.appendChild(card);
        });
    }

    /**
     * Crea il contatore testuale del timer Omnitrix se non già presente nell'HTML.
     */
    _createOmnitrixTimerElement() {
        const el = document.createElement('div');
        el.id = 'omnitrix-status';
        el.style.cssText = `
            font-weight: 700; font-size: 0.95rem; margin-top: 6px;
            color: #2ecc71; text-shadow: 0 1px 3px rgba(0,0,0,0.85);
        `;
        el.innerText = 'OMNITRIX READY (Press Q or 1-0)';
        const hudTop = document.getElementById('hud-top') || document.getElementById('hud') || document.body;
        hudTop.appendChild(el);
        return el;
    }

    /**
     * Crea l'overlay per il lampeggiamento rosso lungo i bordi dello schermo.
     */
    _createScreenBlinkOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'omnitrix-screen-blink';
        overlay.style.cssText = `
            position: fixed; inset: 0; pointer-events: none; z-index: 1500;
            box-shadow: inset 0 0 80px 26px rgba(231, 76, 60, 0.88);
            border: 6px solid rgba(231, 76, 60, 0.92);
            opacity: 0; transition: opacity 0.04s linear;
        `;
        document.body.appendChild(overlay);
        return overlay;
    }

    /**
     * Crea l'overlay grafico per la pausa manuale con tasto ESC in inglese
     * con tasti CONTINUE e MENU (cliccare ovunque sullo schermo equivale a CONTINUE).
     */
    _createPauseOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'pause-overlay';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(10, 14, 20, 0.78);
            display: none; flex-direction: column; align-items: center; justify-content: center;
            color: #ffffff; font-family: sans-serif; z-index: 2000; backdrop-filter: blur(5px);
            cursor: pointer;
        `;
        overlay.innerHTML = `
            <div class="menu-box" style="cursor: default;">
                <h1 style="font-size: 2.6rem; letter-spacing: 4px; margin: 0 0 8px 0; color: #2ecc71;">PAUSED</h1>
                <p class="menu-subtitle" style="margin-bottom: 24px;">Press <b>ESC</b> or click anywhere to resume</p>
                <div class="menu-buttons">
                    <button type="button" class="menu-btn primary" id="btn-pause-continue">CONTINUE</button>
                    <button type="button" class="menu-btn danger" id="btn-pause-menu">MENU</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const resumeGame = () => {
            overlay.style.display = 'none';
            this.events.emit('ui:requestResume');
        };

        // Cliccare ovunque sullo sfondo o su CONTINUE riprende la partita
        overlay.addEventListener('click', (e) => {
            if (e.target.id === 'btn-pause-menu') return;
            resumeGame();
        });

        const menuBtn = overlay.querySelector('#btn-pause-menu');
        if (menuBtn) {
            menuBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showMainMenu();
            });
        }

        return overlay;
    }

    /**
     * Crea la schermata di sconfitta ("YOU LOSE") con i pulsanti TRY AGAIN e MENU.
     */
    _createGameOverOverlay() {
        const existing = document.getElementById('gameover-overlay');
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.id = 'gameover-overlay';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(15, 6, 8, 0.84);
            display: none; flex-direction: column; align-items: center; justify-content: center;
            color: #ffffff; font-family: sans-serif; z-index: 2500; backdrop-filter: blur(6px);
        `;
        overlay.innerHTML = `
            <div class="menu-box" style="border-color: #e74c3c; box-shadow: 0 0 45px rgba(231, 76, 60, 0.45);">
                <h1 style="font-size: 2.8rem; letter-spacing: 4px; margin: 0 0 8px 0; color: #ff4757;">YOU LOSE</h1>
                <p id="gameover-stats" class="menu-subtitle" style="font-size: 14px; color: #ecf0f1; margin-bottom: 24px;">Wave: 1 | Score: 0</p>
                <div class="menu-buttons">
                    <button type="button" class="menu-btn primary" id="btn-gameover-retry">TRY AGAIN</button>
                    <button type="button" class="menu-btn danger" id="btn-gameover-menu">MENU</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const retryBtn = overlay.querySelector('#btn-gameover-retry');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                this.isGameOverOpen = false;
                overlay.style.display = 'none';
                if (this.bossHudEl) this.bossHudEl.classList.add('hidden');
                if (this.abilityHudEl) this.abilityHudEl.style.display = 'flex';
                if (typeof this.onStartMode === 'function') {
                    this.onStartMode(this.lastMode || 'infinite');
                }
            });
        }

        const menuBtn = overlay.querySelector('#btn-gameover-menu');
        if (menuBtn) {
            menuBtn.addEventListener('click', () => {
                this.showMainMenu();
            });
        }

        return overlay;
    }

    /**
     * Crea il pannello in basso a destra con LMB/E, RMB/F e SHIFT,
     * mostrando cosa fa ogni tasto e il conto alla rovescia del cooldown.
     */
    _createAbilityCooldownHUD() {
        let container = document.getElementById('ability-cooldown-hud');
        if (!container) {
            container = document.createElement('div');
            container.id = 'ability-cooldown-hud';
            document.body.appendChild(container);
        }
        container.style.display = 'none';

        const slots = [
            { key: 'primary',   shortcut: 'LMB / E' },
            { key: 'secondary', shortcut: 'RMB / F' },
            { key: 'shift',     shortcut: 'SHIFT'   }
        ];

        container.innerHTML = slots.map(s => `
            <div class="ability-slot-card ready" id="cd-card-${s.key}">
                <div class="ability-slot-fill" id="cd-fill-${s.key}"></div>
                <div class="ability-slot-key">${s.shortcut}</div>
                <div class="ability-slot-name" id="cd-name-${s.key}">Punch</div>
                <div class="ability-slot-timer" id="cd-timer-${s.key}">READY</div>
            </div>
        `).join('');

        return container;
    }

    /**
     * Popola la griglia di selezione degli alieni nell'Omnitrix numerandoli da 1 a 19.
     */
    _buildAlienGrid() {
        if (!this.gridEl) return;
        this.gridEl.innerHTML = '';

        ALIENS.forEach((alien, idx) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'alien-card';
            const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
            card.style.borderColor = hexColor;

            // Legge i nomi delle mosse direttamente dal rispettivo XAbility.js!
            const handler = this.abilities ? this.abilities.get(alien.id) : null;
            const abilitySummary = (handler && typeof handler.getSummaryText === 'function')
                ? handler.getSummaryText()
                : alien.desc;

            card.innerHTML = `
                <div class="alien-dot" style="background: ${hexColor}; box-shadow: 0 0 10px ${hexColor};"></div>
                <strong style="color: ${hexColor}">${idx + 1}. ${alien.name}</strong>
                <p style="color: #dcdde1;">${abilitySummary}</p>
            `;
            card.addEventListener('click', () => {
                this.toggleMenu(false);
                if (typeof this.onSelectAlien === 'function') {
                    this.onSelectAlien(alien);
                }
            });
            this.gridEl.appendChild(card);
        });

        if (this.closeBtn) {
            this.closeBtn.addEventListener('click', () => this.toggleMenu(false));
        }
    }

    /**
     * Apre o chiude il menu di selezione alieni sincronizzando InputManager.
     * @param {boolean} show - True per mostrare, false per nascondere.
     */
    toggleMenu(show) {
        if (!this.menuEl) return;
        this.menuEl.style.display = show ? 'block' : 'none';
        if (this.input) {
            this.input.menuOpen = show;
            if (show) this.input.resetAll();
        }
        this.events.emit('ui:menuToggled', show);
    }

    /**
     * Registra i listener sull'EventBus per sincronizzare HUD, timer, lampeggiamenti, boss, pausa e Game Over.
     */
    _bindEvents() {
        // Permette di chiudere il menu Omnitrix con Q/ESC
        this.events.on('input:menuKey', (code) => {
            if (!this.input || !this.input.menuOpen) return;
            if (code === 'KeyQ' || code === 'Escape') {
                this.toggleMenu(false);
            }
        });

        this.events.on('player:hpChanged', ({ hp, maxHp, isAlien }) => {
            const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
            if (this.hpBarFillEl) {
                this.hpBarFillEl.style.width = `${pct}%`;
                this.hpBarFillEl.style.backgroundColor = isAlien ? '#3498db' : '#2ecc71';
            }
            if (this.hpTextEl) {
                this.hpTextEl.innerText = `${Math.ceil(hp)} / ${maxHp} HP`;
            }
        });

        this.events.on('player:transformed', ({ name, color, desc }) => {
            if (this.formNameEl) {
                this.formNameEl.innerText = name.toUpperCase();
                this.formNameEl.style.color = color;
            }
            if (this.formDescEl) {
                this.formDescEl.innerText = desc || '';
            }
        });

        this.events.on('player:reverted', ({ desc }) => {
            if (this.formNameEl) {
                this.formNameEl.innerText = 'BEN TENNYSON';
                this.formNameEl.style.color = '#2ecc71';
            }
            if (this.formDescEl) {
                this.formDescEl.innerText = desc || '';
            }
            if (this.screenBlinkOverlay) {
                this.screenBlinkOverlay.style.opacity = '0';
            }
        });

        this.events.on('player:extraStatus', (text) => {
            if (this.extraStatusEl) {
                this.extraStatusEl.innerText = text || '';
            }
        });

        // Conto alla rovescia durata trasformazione / ricarica Omnitrix
        this.events.on('omnitrix:updated', ({ state, seconds }) => {
            if (!this.omnitrixEl) return;

            if (state === 'active') {
                this.omnitrixEl.style.color = seconds <= 5 ? '#ff4757' : '#e74c3c';
                this.omnitrixEl.innerText = `OMNITRIX ENERGY: ${seconds}s (Q to revert)`;
            } else if (state === 'cooldown') {
                this.omnitrixEl.style.color = '#f39c12';
                this.omnitrixEl.innerText = `Omnitrix Recharging: ${seconds}s`;
            } else {
                this.omnitrixEl.style.color = '#2ecc71';
                this.omnitrixEl.innerText = 'OMNITRIX READY (Press Q or 1-0)';
            }
        });

        // Lampeggiamento accelerato sul bordo dello schermo
        this.events.on('omnitrix:warningBlink', ({ intensity }) => {
            if (this.screenBlinkOverlay) {
                this.screenBlinkOverlay.style.opacity = intensity.toFixed(2);
            }
        });

        // Overlay pausa manuale ESC (non si apre se è attiva la schermata You Lose)
        this.events.on('game:pauseChanged', ({ paused }) => {
            if (this.pauseOverlay) {
                this.pauseOverlay.style.display = (paused && !this.isGameOverOpen) ? 'flex' : 'none';
            }
        });

        // Schermata YOU LOSE alla morte di Ben
        this.events.on('game:over', ({ score, wave }) => {
            this.isGameOverOpen = true;
            if (this.pauseOverlay) this.pauseOverlay.style.display = 'none';
            if (this.gameOverOverlay) {
                const statsEl = this.gameOverOverlay.querySelector('#gameover-stats');
                if (statsEl) {
                    statsEl.innerText = `Wave Reached: ${wave}  |  Final Score: ${score}`;
                }
                this.gameOverOverlay.style.display = 'flex';
            }
        });

        // HUD Barra della vita del Boss
        this.events.on('boss:spawned', ({ name, hp, maxHp }) => {
            if (!this.bossHudEl) return;
            this.bossHudEl.classList.remove('hidden');
            if (this.bossNameEl) this.bossNameEl.innerText = name.toUpperCase();
            if (this.bossHpFillEl) this.bossHpFillEl.style.width = '100%';
            if (this.bossHpTextEl) this.bossHpTextEl.innerText = `${Math.ceil(hp)} / ${maxHp}`;
        });

        this.events.on('boss:hpChanged', ({ hp, maxHp }) => {
            if (!this.bossHudEl) return;
            const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
            if (this.bossHpFillEl) this.bossHpFillEl.style.width = `${pct}%`;
            if (this.bossHpTextEl) this.bossHpTextEl.innerText = `${Math.ceil(hp)} / ${maxHp}`;
        });

        this.events.on('boss:defeated', () => {
            if (this.bossHudEl) this.bossHudEl.classList.add('hidden');
        });

        // Supporta sia gli eventi originali (score:changed / wave:changed) sia quelli nuovi
        const updateWave = (wave) => {
            if (this.waveEl) this.waveEl.innerText = `Wave: ${wave}`;
        };
        const updateScore = (score) => {
            if (this.scoreEl) this.scoreEl.innerText = `Score: ${score}`;
        };

        // Aggiorna i 3 box abilità/cooldown in basso a destra (nascondendo quelli non disponibili)
        this.events.on('abilities:updated', (state) => {
            for (const slot of ['primary', 'secondary', 'shift']) {
                const info = state[slot];
                const cardEl = document.getElementById(`cd-card-${slot}`);
                const nameEl = document.getElementById(`cd-name-${slot}`);
                const timerEl = document.getElementById(`cd-timer-${slot}`);
                const fillEl = document.getElementById(`cd-fill-${slot}`);
                if (!cardEl || !info) continue;

                // Nasconde il box se lo slot è disattivato (Cannonbolt LMB/RMB), non ha SHIFT o sei Ben
                if (!info.available || info.enabled === false || (slot === 'shift' && info.hasShift === false)) {
                    cardEl.style.display = 'none';
                    continue;
                }

                cardEl.style.display = 'block';
                nameEl.innerText = info.name;

                if (info.active) {
                    cardEl.className = 'ability-slot-card active-hold';
                    fillEl.style.transform = 'scaleY(1)';
                    timerEl.innerText = 'ACTIVE';
                } else if (info.remainingSec > 0) {
                    cardEl.className = 'ability-slot-card on-cooldown';
                    fillEl.style.transform = `scaleY(${info.ratio.toFixed(3)})`;
                    timerEl.innerText = `${info.remainingSec.toFixed(1)}s`;
                } else {
                    cardEl.className = 'ability-slot-card ready';
                    fillEl.style.transform = 'scaleY(0)';
                    timerEl.innerText = 'READY';
                }
            }
        });

        this.events.on('wave:changed', updateWave);
        this.events.on('game:waveChanged', updateWave);
        this.events.on('score:changed', updateScore);
        this.events.on('game:scoreChanged', updateScore);
    }
}