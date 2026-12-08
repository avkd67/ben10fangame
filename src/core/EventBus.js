/**
 * FILE: src/core/EventBus.js
 * SCOPO: Implementa il pattern Publish/Subscribe (Bus degli eventi). Permette ai vari moduli
 * (es. Player, Boss, WaveManager, UIManager) di comunicare senza dipendere direttamente l'uno dall'altro.
 */
export class EventBus {
    /**
     * Inizializza il registro interno degli ascoltatori di eventi.
     */
    constructor() {
        // Dizionario che mappa il nome dell'evento (stringa) a un array di funzioni callback
        this.listeners = {};
    }

    /**
     * Registra una funzione da eseguire ogni volta che viene emesso uno specifico evento.
     * @param {string} event - Nome identificativo dell'evento (es. 'score:changed').
     * @param {Function} callback - Funzione da invocare con i dati dell'evento.
     */
    on(event, callback) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(callback);
    }

    /**
     * Scatena un evento passando eventuali dati a tutti gli ascoltatori registrati.
     * @param {string} event - Nome dell'evento da notificare.
     * @param {*} data - Dati opzionali da trasmettere alle callback.
     */
    emit(event, data) {
        if (!this.listeners[event]) return;
        this.listeners[event].forEach(cb => cb(data));
    }
}