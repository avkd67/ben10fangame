/**
 * FILE: src/ui/UIManager.js
 * SCOPO: Gestisce tutta l'interfaccia utente 2D (HUD, barra HP, timer Omnitrix,
 * lampeggiamento bordo schermo negli ultimi secondi, griglia selezione alieni,
 * menu di pausa ESC e schermata Game Over).
 */
import { ALIENS } from '../data/aliens.js';

export class UIManager {
    /**
     * Collega i riferimenti DOM dell'HUD e registra i listener sugli eventi del gioco.
     * @param {EventBus} events - Bus eventi centrale.
     * @param {InputManager} input - Gestore input per sincronizzare menuOpen.
     * @param {Object} callbacks - Oggetto con callback { onSelectAlien }.
     */
    constructor(events, input, callbacks = {}) {
        this.events = events;
        this.input = input;
        this.onSelectAlien = callbacks.onSelectAlien;

        // Riferimenti agli elementi HUD esistenti nel DOM
        this.formNameEl = document.getElementById('form-name');
        this.formDescEl = document.getElementById('form-desc');
        this.extraStatusEl = document.getElementById('extra-status');
        this.hpBarFillEl = document.getElementById('hp-bar-fill');
        this.hpTextEl = document.getElementById('hp-text');
        this.waveEl = document.getElementById('wave-count') || document.getElementById('wave-num');
        this.scoreEl = document.getElementById('score-count') || document.getElementById('score-num');

        // Elemento timer Omnitrix
        this.omnitrixEl = document.getElementById('omnitrix-status') || this._createOmnitrixTimerElement();

        // Griglia / menu selezione alieni (supporta entrambi i possibili ID dell'HTML)
        this.menuEl = document.getElementById('omnitrix-menu') || document.getElementById('alien-menu');
        this.gridEl = document.getElementById('alien-grid');
        this.closeBtn = document.getElementById('close-menu-btn') || document.getElementById('close-omnitrix');

        // Overlay lampeggiamento rosso sul bordo dello schermo
        this.screenBlinkOverlay = this._createScreenBlinkOverlay();

        // Overlay pausa manuale (ESC)
        this.pauseOverlay = this._createPauseOverlay();

        this._buildAlienGrid();
        this._bindEvents();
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
        el.innerText = 'OMNITRIX READY (Press Q)';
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
     * Crea l'overlay grafico per la pausa manuale con tasto ESC.
     */
    _createPauseOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'pause-overlay';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(10, 14, 20, 0.72);
            display: none; flex-direction: column; align-items: center; justify-content: center;
            color: #ffffff; font-family: sans-serif; z-index: 2000; backdrop-filter: blur(4px);
        `;
        overlay.innerHTML = `
            <h1 style="font-size: 3rem; letter-spacing: 4px; margin: 0 0 12px 0; color: #2ecc71;">PAUSA</h1>
            <p style="font-size: 1.1rem; opacity: 0.85;">Premi <b>ESC</b> per riprendere</p>
        `;
        document.body.appendChild(overlay);
        return overlay;
    }

    /**
     * Popola la griglia di selezione degli alieni nell'Omnitrix.
     */
    _buildAlienGrid() {
        if (!this.gridEl) return;
        this.gridEl.innerHTML = '';

        ALIENS.forEach((alien, idx) => {
            const card = document.createElement('button');
            card.className = 'alien-card';
            const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
            card.style.borderColor = hexColor;
            card.innerHTML = `
                <strong style="color: ${hexColor}">${idx + 1 === 10 ? 0 : idx + 1}. ${alien.name}</strong>
                <span>${alien.desc}</span>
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
        this.menuEl.style.display = show ? 'flex' : 'none';
        if (this.input) {
            this.input.menuOpen = show;
            if (show) this.input.resetAll();
        }
        this.events.emit('ui:menuToggled', show);
    }

    /**
     * Registra i listener sull'EventBus per sincronizzare HUD, timer, lampeggiamenti e pausa.
     */
    _bindEvents() {
        // Permette di chiudere il menu Omnitrix con Q/ESC o selezionare con i tasti 1-9, 0
        this.events.on('input:menuKey', (code) => {
            if (!this.input || !this.input.menuOpen) return;
            if (code === 'KeyQ' || code === 'Escape') {
                this.toggleMenu(false);
                return;
            }
            if (code.startsWith('Digit')) {
                const digit = parseInt(code.replace('Digit', ''), 10);
                const index = digit === 0 ? 9 : digit - 1;
                if (ALIENS[index]) {
                    this.toggleMenu(false);
                    if (typeof this.onSelectAlien === 'function') {
                        this.onSelectAlien(ALIENS[index]);
                    }
                }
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
                this.omnitrixEl.innerText = 'OMNITRIX READY (Press Q)';
            }
        });

        // Lampeggiamento accelerato sul bordo dello schermo
        this.events.on('omnitrix:warningBlink', ({ intensity }) => {
            if (this.screenBlinkOverlay) {
                this.screenBlinkOverlay.style.opacity = intensity.toFixed(2);
            }
        });

        // Overlay pausa manuale ESC (non si apre se il menu alieni è già aperto)
        this.events.on('game:pauseChanged', ({ paused }) => {
            if (this.pauseOverlay) {
                this.pauseOverlay.style.display = paused ? 'flex' : 'none';
            }
        });

        // Supporta sia gli eventi originali (score:changed / wave:changed) sia quelli nuovi
        const updateWave = (wave) => {
            if (this.waveEl) this.waveEl.innerText = wave;
        };
        const updateScore = (score) => {
            if (this.scoreEl) this.scoreEl.innerText = score;
        };

        this.events.on('wave:changed', updateWave);
        this.events.on('game:waveChanged', updateWave);
        this.events.on('score:changed', updateScore);
        this.events.on('game:scoreChanged', updateScore);
    }
}