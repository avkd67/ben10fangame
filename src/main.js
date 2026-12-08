/**
 * FILE: src/main.js
 * SCOPO: Punto di ingresso (entry point) dell'applicazione. Attende il caricamento completo
 * del DOM, istanzia la classe principale Game e avvia il ciclo di aggiornamento/rendering.
 */
import { Game } from './core/Game.js';

// Attende che tutti gli elementi HTML dell'interfaccia siano pronti prima di avviare il gioco
window.addEventListener('DOMContentLoaded', () => {
    // Istanza principale che coordina scena 3D, giocatore, nemici e UI
    const game = new Game();
    // Avvia il game loop infinito (requestAnimationFrame)
    game.start();
});

