/**
 * FILE: src/abilities/aliens/WildmuttAbility.js
 * SCOPO: Gestisce il moveset di Wildmutt (ruggito sonico frontale su F e balzo ferino su SHIFT).
 */

import * as THREE from 'three';
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';


const WILDMUTT_ABILITIES = {
    primary:   { name: 'Wild Claw',    cooldown: 0.30 },
    secondary: { name: 'Mutt Bite', cooldown: 6.0  },
    shift:     { name: '—',             cooldown: 0, hasShift: false }
};

// Parametri personalizzabili di Wildmutt
const WILDMUTT_PARAMS = {
    leapSearchRange: 14.0,
    biteDamage: 3000,
    biteKnockback: 2.8,
    colorHex: 0xe67e22
};
export class WildmuttAbility extends BaseAlienAbility {
    constructor(game) {
        super(game, WILDMUTT_ABILITIES);
    }

    onSecondary(player) {
        const origin = player.activeMesh.position;
        let nearestIdx = -1;
        let bestDist = WILDMUTT_PARAMS.leapSearchRange;

        for (let i = 0; i < this.game.enemies.length; i++) {
            const enemy = this.game.enemies[i];
            if (!enemy || !enemy.mesh) continue;
            const d = origin.distanceTo(enemy.mesh.position);
            if (d < bestDist) {
                bestDist = d;
                nearestIdx = i;
            }
        }

        // Se non c'è nessun nemico nel raggio di balzo, non consumare cooldown
        if (nearestIdx === -1) {
            this.setSlotActive('secondary', true);
            setTimeout(() => this.setSlotActive('secondary', false), 0);
            return;
        }

        const target = this.game.enemies[nearestIdx];
        const targetPos = target.mesh.position.clone();
        const startPos = origin.clone();

        // Orienta Wildmutt verso il bersaglio e atterra appena davanti a lui
        const dir = new THREE.Vector3().subVectors(targetPos, startPos);
        dir.y = 0;
        if (dir.lengthSq() > 0.001) {
            dir.normalize();
            player.activeMesh.rotation.y = Math.atan2(dir.x, dir.z);
            player.activeMesh.position.x = THREE.MathUtils.clamp(targetPos.x - dir.x * 1.1, -24, 24);
            player.activeMesh.position.z = THREE.MathUtils.clamp(targetPos.z - dir.z * 1.1, -24, 24);
        }

        // Effetto scia del balzo + onda d'impatto del morso
        this.game.vfx.spawnLightningBolt(startPos, targetPos, WILDMUTT_PARAMS.colorHex);
        this.game.vfx.showSemiRing(player.activeMesh.position, player.activeMesh.rotation.y, 2.8, WILDMUTT_PARAMS.colorHex);

        const biteDmg = player.activeAlien.secondaryDmg || WILDMUTT_PARAMS.biteDamage;
        this.game.damageEnemy(nearestIdx, biteDmg, WILDMUTT_PARAMS.biteKnockback, startPos);
    }

    onShiftPress(player) {}
}