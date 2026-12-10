/**
 * FILE: src/abilities/aliens/DiamondheadAbility.js
 * SCOPO: Spara proiettili di cristallo su Destro/F e crea una zona cristallizzata a terra su SHIFT.
 */
import { BaseAlienAbility } from '../BaseAlienAbility.js';
import { SkillPool } from '../skills/SkillPool.js';

const DIAMONDHEAD_ABILITIES = {
    primary:   { name: 'Lapis Fist',  cooldown: 0.40 },
    secondary: { name: 'Crystal Shard',  cooldown: 2.5  },
    shift:     { name: 'Crazy Diamonds', cooldown: 7.0  }
};

const DIAMONDHEAD_PARAMS = {
    shardSpeed: 0.50,
    shardRadius: 1.25,
    zoneRadius: 4.2,
    zoneDuration: 260,
    zoneTickRate: 22,
    zoneDmg: 320,
    colorHex: 0x2ecc71
};

export class DiamondheadAbility extends BaseAlienAbility {
    // Proiettili su tasto destro / F
    onSecondary(player) {
        SkillPool.shootProjectile(this.game, player, {
            dmg: player.activeAlien.secondaryDmg || 1000,
            speed: DIAMONDHEAD_PARAMS.shardSpeed,
            life: 85,
            hitRadius: DIAMONDHEAD_PARAMS.shardRadius,
            colorHex: DIAMONDHEAD_PARAMS.colorHex,
            isCrystal: true
        });
    }

    // Zona cristallizzata persistente con spine su SHIFT
    onShiftPress(player) {
        SkillPool.spawnZone(this.game, player, {
            forwardOffset: 3.5,
            radius: DIAMONDHEAD_PARAMS.zoneRadius,
            duration: DIAMONDHEAD_PARAMS.zoneDuration,
            tickRate: DIAMONDHEAD_PARAMS.zoneTickRate,
            dmg: DIAMONDHEAD_PARAMS.zoneDmg,
            knockback: 0.2,
            colorHex: DIAMONDHEAD_PARAMS.colorHex,
            withCrystals: true
        });
    }
}