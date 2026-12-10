/**
 * FILE: src/abilities/skills/SkillPool.js
 * SCOPO: Pool centralizzato di abilità atomiche parametriche riutilizzabili dai vari XAbility.js.
 * Ogni skill accetta parametri personalizzabili (danno, raggio, rimbalzi, colore, velocità, durata)
 * in modo che eroi con poteri affini abbiano feeling e bilanciamento distinti.
 */
import * as THREE from 'three';

export const SkillPool = {
    /**
     * Scaglia un fulmine ad arco che colpisce il bersaglio davanti al giocatore e rimbalza
     * fino a `maxChains` nemici vicini entro `chainRange`.
     */
    castLightning(game, player, {
        dmg = 1000,
        range = 8.5,
        chainRange = 5.5,
        maxChains = 2,
        colorHex = 0x3498db,
        knockback = 1.4
    } = {}) {
        const origin = player.activeMesh.position.clone();
        const forward = player.getForwardVector();
        const visited = new Set();

        // Trova il primo nemico nel cono frontale
        let currentIdx = -1;
        let bestDist = range;
        for (let i = 0; i < game.enemies.length; i++) {
            const toEnemy = new THREE.Vector3().subVectors(game.enemies[i].mesh.position, origin);
            toEnemy.y = 0;
            const d = toEnemy.length();
            if (d <= bestDist && d > 0.01) {
                toEnemy.normalize();
                if (forward.angleTo(toEnemy) <= Math.PI / 3.2) {
                    bestDist = d;
                    currentIdx = i;
                }
            }
        }

        // Se non c'è nessuno davanti, scarica un fulmine a vuoto in avanti
        if (currentIdx === -1) {
            const endPos = origin.clone().addScaledVector(forward, range * 0.75);
            game.vfx.spawnLightningBolt(origin, endPos, colorHex);
            return;
        }

        let prevPos = origin;
        let hops = 0;

        while (currentIdx !== -1 && hops <= maxChains) {
            const target = game.enemies[currentIdx];
            if (!target) break;

            visited.add(target);
            const targetPos = target.mesh.position.clone();
            game.vfx.spawnLightningBolt(prevPos, targetPos, colorHex);

            const hopDmg = Math.round(dmg * Math.pow(0.82, hops));
            game.damageEnemy(currentIdx, hopDmg, knockback, prevPos);

            prevPos = targetPos;
            hops++;

            // Cerca il prossimo nemico non ancora colpito per il rimbalzo
            let nextIdx = -1;
            let bestChainDist = chainRange;
            for (let j = 0; j < game.enemies.length; j++) {
                const candidate = game.enemies[j];
                if (visited.has(candidate)) continue;
                const d = prevPos.distanceTo(candidate.mesh.position);
                if (d <= bestChainDist) {
                    bestChainDist = d;
                    nextIdx = j;
                }
            }
            currentIdx = nextIdx;
        }
    },

    /**
     * Lancia un proiettile lineare o un masso rotante.
     */
    shootProjectile(game, player, {
        dmg = 1000,
        speed = 0.40,
        life = 85,
        hitRadius = 1.3,
        colorHex = 0x2ecc71,
        isBoulder = false,
        isCrystal = false,
        rootFrames = 0,
        spawnHeight = 0.95,
        ...extraOpts
    } = {}) {
        const pos = player.activeMesh.position.clone();
        pos.y += spawnHeight;
        game.spawnProjectile({
            pos,
            dir: player.getForwardVector(),
            speed,
            life,
            dmg,
            hitRadius,
            colorHex,
            isBoulder,
            isCrystal,
            rootFrames,
            ...extraOpts
        });
    },

    /**
     * Proietta un cono elementale o sonico davanti all'eroe.
     */
    emitCone(game, player, {
        dmg = 1000,
        range = 6.5,
        angle = Math.PI / 4,
        colorHex = 0xff5722,
        knockback = 1.6,
        duration = 12
    } = {}) {
        const origin = player.activeMesh.position;
        game.vfx.showCone(origin, player.activeMesh.rotation.y, colorHex, duration);
        const forward = player.getForwardVector();

        for (let i = game.enemies.length - 1; i >= 0; i--) {
            const toEnemy = new THREE.Vector3().subVectors(game.enemies[i].mesh.position, origin);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist <= range && dist > 0.01) {
                toEnemy.normalize();
                if (forward.angleTo(toEnemy) <= angle) {
                    game.damageEnemy(i, dmg, knockback, origin);
                }
            }
        }
    },

    /**
     * Crea una zona persistente a terra (acido, cristalli, scarica elettrica, vortice).
     */
    spawnZone(game, player, {
        forwardOffset = 4.5,
        radius = 4.0,
        duration = 210,
        tickRate = 25,
        dmg = 350,
        knockback = 0.3,
        colorHex = 0x8bc34a,
        withCrystals = false
    } = {}) {
        const forward = player.getForwardVector();
        const origin = player.activeMesh.position;
        game.spawnHazardZone({
            pos: new THREE.Vector3(
                origin.x + forward.x * forwardOffset,
                0.08,
                origin.z + forward.z * forwardOffset
            ),
            radius,
            duration,
            tickRate,
            dmg,
            knockback,
            colorHex,
            withCrystals
        });
    },

    /**
     * Onda d'urto circolare istantanea attorno all'eroe.
     */
    shockwave(game, player, {
        dmg = 1000,
        radius = 4.5,
        colorHex = 0xf1c40f,
        knockback = 2.4
    } = {}) {
        const origin = player.activeMesh.position;
        game.vfx.showSpinRing(origin, radius, colorHex, 18);
        for (let i = game.enemies.length - 1; i >= 0; i--) {
            if (origin.distanceTo(game.enemies[i].mesh.position) <= radius) {
                game.damageEnemy(i, dmg, knockback, origin);
            }
        }
    },

    /**
     * Scatto fulmineo in avanti che danneggia i nemici lungo la scia.
     */
    dash(game, player, {
        distance = 6.0,
        dmg = 800,
        hitRadius = 1.8,
        colorHex = 0x3498db
    } = {}) {
        const start = player.position.clone();
        const forward = player.getForwardVector();
        const end = start.clone().addScaledVector(forward, distance);
        end.x = THREE.MathUtils.clamp(end.x, -24, 24);
        end.z = THREE.MathUtils.clamp(end.z, -24, 24);

        game.vfx.spawnLightningBolt(start, end, colorHex);
        player.position.copy(end);

        for (let i = game.enemies.length - 1; i >= 0; i--) {
            const ePos = game.enemies[i].mesh.position;
            if (ePos.distanceTo(start) <= distance && ePos.distanceTo(end) <= distance) {
                game.damageEnemy(i, dmg, 1.5, start);
            }
        }
    }
};