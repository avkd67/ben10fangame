/**
 * FILE: src/data/enemies.js
 * SCOPO: Definisce gli archetipi di nemici comuni (HP: 500 per i nemici leggeri, 1000 per i più forti,
 * danno inflitto al giocatore, velocità, comportamento IA e punteggio rilasciato).
 */

// Dizionario degli archetipi di nemici utilizzabili da WaveManager
export const ENEMY_TYPES = {
    // Nemico piccolo standard (500 HP)
    grunt: {
        id: 'grunt',
        name: 'Tech Drone',
        color: 0x95a5a6,
        scale: [1.1, 1.4, 1.1],
        hp: 500,
        dmg: 250,
        speed: 0.04,
        score: 10,
        aiType: 'melee',
        canBeSwallowed: true
    },
    // Nemico piccolo velocista (500 HP)
    runner: {
        id: 'runner',
        name: 'Cyber Hound',
        color: 0xe67e22,
        scale: [0.85, 0.9, 1.3],
        hp: 500,
        dmg: 200,
        speed: 0.075,
        score: 15,
        aiType: 'melee',
        canBeSwallowed: true
    },
    // Nemico forte e corazzato (1000 HP)
    brute: {
        id: 'brute',
        name: 'Null Guardian',
        color: 0x8e44ad,
        scale: [1.7, 2.2, 1.7],
        hp: 1000,
        dmg: 450,
        speed: 0.025,
        score: 30,
        aiType: 'melee',
        canBeSwallowed: false
    },
    // Nemico avanzato a distanza (1000 HP)
    shooter: {
        id: 'shooter',
        name: 'Plumber Bot',
        color: 0x2980b9,
        scale: [1.0, 1.6, 1.0],
        hp: 1000,
        dmg: 300,
        speed: 0.032,
        score: 20,
        aiType: 'ranged',
        preferredRange: 11,
        fireCooldown: 150,
        canBeSwallowed: true
    }
};