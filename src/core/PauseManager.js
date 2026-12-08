/**
 * FILE: src/core/PauseManager.js
 * SCOPO: Gestisce centralmente la sospensione del game loop (pausa manuale con ESC
 * e freeze temporizzati per animazioni cinematografiche come la detrasformazione).
 */
export class PauseManager {
    /**
     * @param {EventBus} events - Bus eventi centrale per notificare cambi di stato.
     */
    constructor(events) {
        this.events = events;
        this.isManualPaused = false;
        this.freezeFrames = 0;
        this._onFreezeComplete = null;
        this._onKeyDown = this._handleKeyDown.bind(this);

        window.addEventListener('keydown', this._onKeyDown);
    }

    /**
     * Indica se la simulazione deve restare ferma in questo frame.
     * @returns {boolean}
     */
    get isFrozen() {
        return this.isManualPaused || this.freezeFrames > 0;
    }

    /**
     * Attiva o disattiva la pausa manuale (tasto ESC).
     * Non interviene durante un freeze di detrasformazione o se il menu alieni è aperto.
     * @param {boolean} [forceState] - Stato esplicito opzionale.
     */
    toggleManualPause(forceState) {
        if (this.freezeFrames > 0) return;

        const nextState = typeof forceState === 'boolean' ? forceState : !this.isManualPaused;
        if (this.isManualPaused === nextState) return;

        this.isManualPaused = nextState;
        this.events.emit('game:pauseChanged', {
            paused: this.isManualPaused,
            reason: 'manual'
        });
    }

    /**
     * Blocca tutta la logica di gioco per un certo numero di frame (a 60 FPS: 84 frame ≈ 1.4s),
     * eseguendo una callback opzionale allo scadere.
     * @param {number} durationFrames - Durata del blocco in frame.
     * @param {Function|null} [onComplete] - Funzione eseguita al termine del freeze.
     */
    triggerFreeze(durationFrames, onComplete = null) {
        this.freezeFrames = Math.max(1, Math.round(durationFrames));
        this._onFreezeComplete = onComplete;
        this.events.emit('game:freezeStarted', { durationFrames: this.freezeFrames });
    }

    /**
     * Avanza il contatore del freeze temporizzato; va chiamato a ogni frame del loop.
     * @returns {boolean} True se il gioco è attualmente bloccato e deve saltare l'update fisico.
     */
    update() {
        if (this.freezeFrames > 0) {
            this.freezeFrames--;
            if (this.freezeFrames === 0) {
                const cb = this._onFreezeComplete;
                this._onFreezeComplete = null;
                this.events.emit('game:freezeEnded');
                if (typeof cb === 'function') cb();
            }
            return true;
        }

        return this.isManualPaused;
    }

    /**
     * Intercetta il tasto ESC per attivare/disattivare la pausa.
     * @param {KeyboardEvent} e
     */
    _handleKeyDown(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            this.toggleManualPause();
        }
    }

    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
    }
}