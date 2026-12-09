/**
 * FILE: src/data/aliens.js
 * SCOPO: Database statico delle configurazioni di Ben Tennyson e dei 19 alieni giocabili.
 * Ogni scheda contiene maxHp, velocità, modelli 3D e i valori di danno separati per ogni mossa
 * (primaryDmg, spinDmg, secondaryDmg, shiftDmg) così da poterli bilanciare singolarmente.
 */

// Configurazione della forma base umana (Ben Tennyson: 2000 HP)
export const BEN_CONFIG = {
    id: 'ben_10',
    name: 'Ben Tennyson',
    modelPath: 'assets/models/ben_10.glb',
    color: 0x2ecc71,
    scale: [1, 1.8, 1],
    maxHp: 2000,
    speed: 0.16,
    primaryDmg: 500,
    primaryRange: 2.7,
    spinDmg: 500,
    spinRange: 3.8,
    secondaryDmg: 500,
    shiftDmg: 500,
    spinAnim: true,
    desc: 'E: Fist (500) | Hold E: Spin (500)'
};

// Array ordinato dei 19 alieni selezionabili nell'Omnitrix (5000 HP ciascuno di default)
export const ALIENS = [
    {
        id: 'heatblast', name: 'Heatblast', modelPath: 'assets/models/aliens/heatblast.glb',
        color: 0xe67e22, scale: [1.1, 1.9, 1.1], maxHp: 5000, speed: 0.16,
        primaryDmg: 500, primaryRange: 3.0, spinDmg: 500, spinRange: 4.2, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0xff5722, secondaryType: 'cone_hold', coneColor: 0xff5722, canFly: true,
        desc: 'E: Fire Fist (500) | Hold E: Spin (500) | Hold F: Flame Cone (1000) | SPACE: Fly'
    },
    {
        id: 'wildmutt', name: 'Wildmutt', modelPath: 'assets/models/aliens/wildmutt.glb',
        color: 0xd35400, scale: [1.3, 1.4, 1.4], maxHp: 5000, speed: 0.23,
        primaryDmg: 500, primaryRange: 2.9, spinDmg: 500, spinRange: 3.9, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'cone', coneColor: 0xe67e22,
        desc: 'E: Claw (500) | Hold E: Spin (500) | F: Sonic Roar Cone (1000)'
    },
    {
        id: 'diamondhead', name: 'Diamondhead', modelPath: 'assets/models/aliens/diamondhead.glb',
        color: 0x1abc9c, scale: [1.3, 2.2, 1.3], maxHp: 5000, speed: 0.14,
        primaryDmg: 500, primaryRange: 3.1, spinDmg: 500, spinRange: 4.4, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: false, spinCrystals: true, primaryColor: 0x00ffff, secondaryType: 'diamond_field',
        desc: 'E: Crystal Slash (500) | Hold E: Crystal Ring (500) | F: 4s Crystal Zone (1000)'
    },
    {
        id: 'xlr8', name: 'XLR8', modelPath: 'assets/models/aliens/xlr8.glb',
        color: 0x3498db, scale: [0.95, 1.85, 1.2], maxHp: 5000, speed: 0.30,
        primaryDmg: 500, primaryRange: 2.8, spinDmg: 500, spinRange: 3.8, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0x3498db, secondaryType: 'xlr8_flurry',
        desc: 'E: Tail Slash (500) | Hold E: Spin (500) | F: Speed Flurry (1000) | Passive: Slows Foes'
    },
    {
        id: 'grey_matter', name: 'Grey Matter', modelPath: 'assets/models/aliens/grey_matter.glb',
        color: 0x95a5a6, scale: [0.45, 0.75, 0.45], maxHp: 5000, speed: 0.22,
        primaryDmg: 500, primaryRange: 2.2, spinDmg: 500, spinRange: 3.0, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: false, secondaryType: 'projectile', projColor: 0x2ecc71,
        desc: 'E: Strike (500) | Hold E: Pulse (500) | F: Galvan Pulse Shot (1000)'
    },
    {
        id: 'four_arms', name: 'Four Arms', modelPath: 'assets/models/aliens/four_arms.glb',
        color: 0xe74c3c, scale: [1.6, 2.5, 1.6], maxHp: 5000, speed: 0.13,
        primaryDmg: 500, primaryRange: 3.4, spinDmg: 500, spinRange: 4.6, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'boulder',
        desc: 'E: Fist (500) | Hold E: Spin (500) | F: Giant Boulder (1000)'
    },
    {
        id: 'stinkfly', name: 'Stinkfly', modelPath: 'assets/models/aliens/stinkfly.glb',
        color: 0x8bc34a, scale: [1.2, 1.6, 1.4], maxHp: 5000, speed: 0.18,
        primaryDmg: 500, primaryRange: 2.8, spinDmg: 500, spinRange: 3.8, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0xcddc39, secondaryType: 'acid_pool', canFly: true,
        desc: 'E: Fist (500) | Hold E: Spin (500) | F: Throw Boulder (1000) | SPACE: Fly'
    },
    {
        id: 'ripjaws', name: 'Ripjaws', modelPath: 'assets/models/aliens/ripjaws.glb',
        color: 0x2980b9, scale: [1.05, 2.0, 1.1], maxHp: 5000, speed: 0.21,
        primaryDmg: 500, primaryRange: 2.9, spinDmg: 500, spinRange: 3.8, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'projectile', projColor: 0x3498db,
        desc: 'E: Bite (500) | Hold E: Tail Spin (500) | F: Hydro Jet (1000)'
    },
    {
        id: 'upgrade', name: 'Upgrade', modelPath: 'assets/models/aliens/upgrade.glb',
        color: 0x00ff66, scale: [1.1, 1.95, 1.1], maxHp: 5000, speed: 0.17,
        primaryDmg: 500, primaryRange: 2.8, spinDmg: 500, spinRange: 3.8, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0x00ff66, secondaryType: 'upgrade_possess',
        desc: 'E: Fist (500) | Hold E: Spin (500) | F: Possess Box / Attack (1000) | SHIFT: Exit'
    },
    {
        id: 'ghostfreak', name: 'Ghostfreak', modelPath: 'assets/models/aliens/ghostfreak.glb',
        color: 0x9b59b6, scale: [1.05, 2.1, 1.05], maxHp: 5000, speed: 0.17,
        primaryDmg: 500, primaryRange: 2.8, spinDmg: 500, spinRange: 4.0, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0x9b59b6, secondaryType: 'cone', coneColor: 0x8e44ad,
        desc: 'E: Claw (500) | Hold E: Spin (500) | F: Scare Cone (1000) | SHIFT: Intangibility (1000)'
    },
    {
        id: 'cannonbolt', name: 'Cannonbolt', modelPath: 'assets/models/aliens/cannonbolt.glb',
        color: 0xf1c40f, scale: [1.4, 1.7, 1.4], maxHp: 5000, speed: 0.16,
        primaryDmg: 500, primaryRange: 3.0, spinDmg: 500, spinRange: 4.2, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'projectile', projColor: 0xf1c40f,
        desc: 'E: Slam (500) | Hold E: Spin (500) | F: Energy Shot (1000) | SHIFT: Roll & Crush (1000)'
    },
    {
        id: 'wildvine', name: 'Wildvine', modelPath: 'assets/models/aliens/wildvine.glb',
        color: 0x27ae60, scale: [1.1, 2.2, 1.1], maxHp: 5000, speed: 0.15,
        primaryDmg: 500, primaryRange: 3.5, spinDmg: 500, spinRange: 4.8, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0x27ae60, secondaryType: 'projectile', projColor: 0x2ecc71, canSwing: true, tetherColor: 0x27ae60,
        desc: 'E: Vine Whip (500) | Hold E: Spin (500) | F: Seed Bomb (1000) | SHIFT: Sky-Swing'
    },
    {
        id: 'buzzshock', name: 'Buzzshock', modelPath: 'assets/models/aliens/buzzshock.glb',
        color: 0x050505, scale: [0.65, 1.05, 0.65], maxHp: 4500, speed: 0.24,
        primaryDmg: 450, primaryRange: 2.5, spinDmg: 450, spinRange: 3.4, secondaryDmg: 900, shiftDmg: 900,
        spinAnim: true, primaryColor: 0x00ff88, canFly: true,
        desc: 'E: Spark Jab (450) | Hold E: Volt Spin (450) | RMB/F: 5-Chain Lightning (900) | SHIFT: Volt Dash (900)'
    },
    {
        id: 'upchuck', name: 'Upchuck', modelPath: 'assets/models/aliens/upchuck.glb',
        color: 0x58d68d, scale: [0.9, 1.4, 0.9], maxHp: 5000, speed: 0.16,
        primaryDmg: 500, primaryRange: 2.6, spinDmg: 500, spinRange: 3.6, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'upchuck_swallow',
        desc: 'E: Fist (500) | Hold E: Spin (500) | F: Swallow Enemy | SHIFT: Spit AoE (1000+)'
    },
    {
        id: 'ditto', name: 'Ditto', modelPath: 'assets/models/aliens/ditto.glb',
        color: 0xecf0f1, scale: [0.85, 1.45, 0.85], maxHp: 5000, speed: 0.20,
        primaryDmg: 500, primaryRange: 2.8, spinDmg: 500, spinRange: 3.6, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'ditto_burst',
        desc: 'E: Fist (500) | Hold E: Spin (500) | F: Clone Burst (1000) | SHIFT: Clone'
    },
    {
        id: 'snare_oh', name: 'Snare-oh', modelPath: 'assets/models/aliens/snare_oh.glb',
        color: 0xd4ac0d, scale: [1.0, 2.3, 1.0], maxHp: 5000, speed: 0.16,
        primaryDmg: 500, primaryRange: 3.6, spinDmg: 500, spinRange: 4.8, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, primaryColor: 0xf4d03f, secondaryType: 'projectile', projColor: 0xf4d03f, canSwing: true, tetherColor: 0xf4d03f,
        desc: 'E: Bandage Whip (500) | Hold E: Spin (500) | F: Curse Bolt (1000) | SHIFT: Swing'
    },
    {
        id: 'blitzwolfer', name: 'Blitzwolfer', modelPath: 'assets/models/aliens/blitzwolfer.glb',
        color: 0x7f8c8d, scale: [1.2, 2.05, 1.2], maxHp: 5000, speed: 0.20,
        primaryDmg: 500, primaryRange: 3.0, spinDmg: 500, spinRange: 4.0, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: true, secondaryType: 'cone', coneColor: 0x2ecc71,
        desc: 'E: Claw (500) | Hold E: Spin (500) | F: Ultrasonic Howl Cone (1000)'
    },
    {
        id: 'frankenstrike', name: 'Frankenstrike', modelPath: 'assets/models/aliens/frankenstrike.glb',
        color: 0x5d6d7e, scale: [1.5, 2.4, 1.5], maxHp: 5000, speed: 0.13,
        primaryDmg: 500, primaryRange: 3.2, spinDmg: 500, spinRange: 4.4, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: false, primaryColor: 0x3498db, secondaryType: 'projectile', projColor: 0x3498db,
        desc: 'E: Fist (500) | Hold E: Lightning Ring (500) | F: Electromagnetic Bolt (1000)'
    },
    {
        id: 'eye_guy', name: 'Eye Guy', modelPath: 'assets/models/aliens/eye_guy.glb',
        color: 0xf5b041, scale: [1.2, 2.0, 1.2], maxHp: 5000, speed: 0.16,
        primaryDmg: 500, primaryRange: 2.8, spinDmg: 500, spinRange: 4.0, secondaryDmg: 1000, shiftDmg: 1000,
        spinAnim: false, primaryColor: 0xf1c40f, secondaryType: 'cone', coneColor: 0xf1c40f,
        desc: 'E: Fist (500) | Hold E: 360° Eye Burst (500) | F: Wide Energy Cone (1000)'
    },
    {
        id: 'way_big', name: 'Way Big', modelPath: 'assets/models/aliens/way_big.glb',
        color: 0xc0392b, scale: [5.2, 8.5, 5.2], maxHp: 5000, speed: 0.11,
        primaryDmg: 2000, primaryRange: 5.5, spinDmg: 2000, spinRange: 7.5, secondaryDmg: 2000, shiftDmg: 2000,
        spinAnim: true, secondaryType: 'cone', coneColor: 0x00ffff,
        desc: 'E: Giant Fist (2000) | Hold E: Cosmic Spin (2000) | F: Cosmic Ray Cone (2000)'
    }
];