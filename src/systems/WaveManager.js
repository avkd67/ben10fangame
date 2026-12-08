/**
 * FILE: src/systems/WaveManager.js
 * SCOPO: Regola la progressione delle ondate (Waves) dell'arena. Genera gradualmente i vari
 * archetipi di nemici in base alla difficoltà raggiunta e fa apparire un Boss ogni 3 ondate.
 */
import * as THREE from 'three';
import { ENEMY_TYPES } from '../data/enemies.js';
import { BOSS_TYPES } from '../data/bosses.js';
import { Enemy } from '../entities/Enemy.js';
import { Boss } from '../entities/Boss.js';

export class WaveManager {
    /**
     * Inizializza il gestore delle ondate e avvia subito la Wave 1.
     * @param {Game} game - Riferimento al gioco.
     */
    constructor(game) {
        this.game = game;
        // Numero dell'ondata corrente
        this.wave = 1;
        // Quanti nemici devono ancora entrare nell'arena in questa ondata
        this.enemiesRemainingToSpawn = 0;
        // Contatore in frame tra uno spawn e il successivo
        this.spawnTimer = 0;
        // Riferimento all'eventuale Boss attivo nell'ondata corrente
        this.activeBoss = null;

        this.startWave(1);
    }

    /**
     * Configura una nuova ondata: ogni 3 ondate genera un Boss, altrimenti un gruppo crescente di nemici.
     * @param {number} waveNum - Numero dell'ondata da avviare.
     */
    startWave(waveNum) {
        this.wave = waveNum;
        this.activeBoss = null;
        this.game.events.emit('wave:changed', this.wave);

        if (this.wave % 3 === 0) {
            // Seleziona a rotazione uno dei Boss definiti in BOSS_TYPES
            const bossKeys = Object.keys(BOSS_TYPES);
            const bossCfg = BOSS_TYPES[bossKeys[(Math.floor(this.wave / 3) - 1) % bossKeys.length]];
            const spawnPos = this._randomEdgePosition();
            const boss = new Boss(this.game.scene, this.game.modelFactory, bossCfg, spawnPos, this.game.events);
            this.game.enemies.push(boss);
            this.activeBoss = boss;
            this.enemiesRemainingToSpawn = 2;
        } else {
            this.enemiesRemainingToSpawn = 4 + this.wave * 2;
        }
    }

    /**
     * Controlla ad ogni frame se generare un nuovo nemico o avanzare all'ondata successiva.
     */
    update() {
        if (this.enemiesRemainingToSpawn > 0 && this.game.enemies.length < 9) {
            this.spawnTimer++;
            if (this.spawnTimer >= 110) {
                this.spawnTimer = 0;
                this._spawnWaveEnemy();
                this.enemiesRemainingToSpawn--;
            }
        } else if (this.enemiesRemainingToSpawn === 0 && this.game.enemies.length === 0) {
            this.startWave(this.wave + 1);
        }
    }

    /**
     * Sceglie un tipo di nemico compatibile con il livello dell'ondata attuale e lo inserisce ai bordi
     * con la sua barra vita 3D a vista.
     */
    _spawnWaveEnemy() {
        const pool = ['grunt', 'grunt'];
        if (this.wave >= 2) pool.push('runner', 'shooter');
        if (this.wave >= 4) pool.push('brute');

        const typeKey = pool[Math.floor(Math.random() * pool.length)];
        const cfg = ENEMY_TYPES[typeKey];
        const enemy = new Enemy(this.game.scene, this.game.modelFactory, cfg, this._randomEdgePosition(), this.game.vfx);
        this.game.enemies.push(enemy);
    }

    /**
     * Calcola una posizione casuale lungo il perimetro circolare esterno dell'arena.
     * @returns {THREE.Vector3} Coordinate di spawn.
     */
    _randomEdgePosition() {
        const angle = Math.random() * Math.PI * 2;
        return new THREE.Vector3(Math.cos(angle) * 23, 0, Math.sin(angle) * 23);
    }

    /**
     * Riporta il sistema alla Wave 1 dopo un Game Over.
     */
    reset() {
        this.activeBoss = null;
        this.game.events.emit('boss:defeated');
        this.startWave(1);
    }
}