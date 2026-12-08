/**
 * FILE: src/core/InputManager.js
 * SCOPO: Cattura tutti gli input da tastiera e mouse (inclusa la posizione normalizzata
 * del cursore per orientare la mira del personaggio), distinguendo tra tap, hold e menu.
 */
import * as THREE from 'three';

export class InputManager {
    /**
     * Inizializza lo stato dei tasti, delle coordinate del mouse e collega gli event listener al DOM.
     * @param {HTMLElement} domElement - Canvas WebGL su cui rilevare i click e il movimento del mouse.
     * @param {EventBus} events - Bus condiviso per notificare le azioni di input.
     */
    constructor(domElement, events) {
        // Mappa booleana dei tasti attualmente premuti (es. { KeyW: true })
        this.keys = {};
        // Riferimento all'EventBus per emettere comandi di gioco
        this.events = events;
        // Flag che indica se il menu Omnitrix è aperto (dirotta i tasti sulla UI)
        this.menuOpen = false;

        // Coordinate normalizzate del mouse (NDC: da -1 a +1 su X e Y) per il raycasting 3D
        this.mouseNDC = new THREE.Vector2(0, 0);
        // True dopo il primo movimento del mouse sullo schermo
        this.hasMouseMoved = false;

        // True mentre E o il tasto sinistro del mouse sono tenuti premuti
        this.primaryHeld = false;
        // Contatore dei frame trascorsi dall'inizio della pressione dell'attacco primario
        this.primaryHoldFrames = 0;
        // True se la soglia per lo Spin (Hold E) è già scattata durante questa pressione
        this.primaryHoldTriggered = false;
        // True mentre F o il tasto destro del mouse sono tenuti premuti (es. fiamme Heatblast)
        this.secondaryHeld = false;

        this._bindEvents(domElement);
    }

    /**
     * Registra gli eventi di tastiera, movimento/click del mouse e perdita focus della finestra.
     * @param {HTMLElement} domElement - Elemento canvas del renderer.
     */
    _bindEvents(domElement) {
        window.addEventListener('blur', () => this.resetAll());
        window.addEventListener('contextmenu', (e) => e.preventDefault());

        // Aggiorna le coordinate normalizzate del cursore ad ogni movimento del mouse
        window.addEventListener('mousemove', (e) => {
            this.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
            this.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
            this.hasMouseMoved = true;
        });

        window.addEventListener('keydown', (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }

            if (!this.gameplayActive) return;

            if (this.menuOpen) {
                this.events.emit('input:menuKey', e.code);
                return;
            }

            // Evita ripetizioni automatiche della tastiera mentre si tiene premuto un tasto
            const wasPressed = this.keys[e.code];
            this.keys[e.code] = true;

            if (e.code === 'KeyQ' && !wasPressed) this.events.emit('input:omnitrix');
            if (e.code === 'KeyE' && !wasPressed) this._startPrimary();
            if (e.code === 'KeyF' && !wasPressed) {
                this.secondaryHeld = true;
                this.events.emit('input:secondaryPress');
            }
            if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !wasPressed) {
                this.events.emit('input:shiftPress');
            }
            if (e.code === 'Space' && !wasPressed) {
                this.events.emit('input:jumpPress');
            }

            // Selezione rapida dei 10 alieni preferiti (tasti 1-9 -> slot 0-8, tasto 0 -> slot 9)
            if (e.code.startsWith('Digit') && !wasPressed) {
                const digit = parseInt(e.code.replace('Digit', ''), 10);
                const slotIndex = digit === 0 ? 9 : digit - 1;
                this.events.emit('input:quickSlot', slotIndex);
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
            if (e.code === 'KeyE') this._releasePrimary();
            if (e.code === 'KeyF') this.secondaryHeld = false;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                this.events.emit('input:shiftRelease');
            }
        });

        domElement.addEventListener('mousedown', (e) => {
            if (this.menuOpen) return;
            if (e.button === 0) this._startPrimary();
            else if (e.button === 2) {
                this.secondaryHeld = true;
                this.events.emit('input:secondaryPress');
            }
        });

        domElement.addEventListener('mouseup', (e) => {
            if (e.button === 0) this._releasePrimary();
            else if (e.button === 2) this.secondaryHeld = false;
        });
    }

    /**
     * Avvia il tracciamento di una pressione primaria (E o Click sinistro).
     */
    _startPrimary() {
        this.primaryHeld = true;
        this.primaryHoldFrames = 0;
        this.primaryHoldTriggered = false;
    }

    /**
     * Rilascia l'input primario: se non è scattato lo Spin caricato, attiva l'attacco rapido.
     */
    _releasePrimary() {
        if (this.primaryHeld && !this.primaryHoldTriggered) {
            this.events.emit('input:primaryTap');
        }
        this.primaryHeld = false;
        this.primaryHoldFrames = 0;
        this.primaryHoldTriggered = false;
    }

    /**
     * Calcola la direzione orizzontale desiderata dai tasti WASD o Frecce.
     * @returns {{x: number, z: number}} Componenti X e Z comprese tra -1 e 1.
     */
    getMovementVector() {
        let x = 0;
        let z = 0;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) z -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) z += 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;
        return { x, z };
    }

    /**
     * Verifica se la barra spaziatrice è tenuta premuta (usata per il volo continuo).
     * @returns {boolean} True se Space è premuto.
     */
    isSpaceHeld() {
        return !!this.keys['Space'];
    }

    /**
     * Azzera tutti gli input attivi (usato all'apertura dei menu o quando si cambia finestra).
     */
    resetAll() {
        for (const k in this.keys) this.keys[k] = false;
        this.primaryHeld = false;
        this.primaryHoldFrames = 0;
        this.primaryHoldTriggered = false;
        this.secondaryHeld = false;
        this.events.emit('input:blur');
    }
}