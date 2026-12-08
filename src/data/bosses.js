/**
 * FILE: src/data/bosses.js
 * SCOPO: Configurazione statica dei Boss (Vilgax, Kevin 11), inclusi HP massimi,
 * danno degli attacchi, velocità normale e in fase "Enraged" (<50% HP) e parametri speciali.
 */

// Dizionario dei Boss che compaiono ciclicamente ogni 3 ondate
export const BOSS_TYPES = {
    vilgax: {
        id: 'vilgax',
        name: 'VILGAX',
        color: 0x6c3483,
        enragedColor: 0xc0392b,
        scale: [2.6, 3.6, 2.6],
        hp: 15000,
        dmg: 600,
        speed: 0.045,
        enragedSpeed: 0.068,
        score: 250,
        attackCooldown: 140,
        aoeRadius: 6.5
    },
    kevin11: {
        id: 'kevin11',
        name: 'KEVIN 11 (MUTATED)',
        color: 0x1e8449,
        enragedColor: 0xd35400,
        scale: [2.2, 3.0, 2.2],
        hp: 12000,
        dmg: 500,
        speed: 0.06,
        enragedSpeed: 0.085,
        score: 200,
        attackCooldown: 110,
        aoeRadius: 5.0
    }
};