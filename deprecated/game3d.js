import * as THREE from 'three';

// 1. Scene, Camera, and Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x11161d);
scene.fog = new THREE.Fog(0x11161d, 22, 60);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// 2. Lights
scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
dirLight.position.set(12, 24, 12);
dirLight.castShadow = true;
scene.add(dirLight);

// 3. Arena
const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    new THREE.MeshStandardMaterial({ color: 0x222f3e })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
scene.add(new THREE.GridHelper(50, 50, 0x2ecc71, 0x34495e));

// 4. Player Mesh & Visual Effects
const boxGeo = new THREE.BoxGeometry(1, 1.8, 1);
const sphereGeo = new THREE.SphereGeometry(0.95, 20, 20);
const playerMat = new THREE.MeshStandardMaterial({
    color: 0x2ecc71,
    transparent: true,
    opacity: 1.0
});
const playerMesh = new THREE.Mesh(boxGeo, playerMat);
playerMesh.position.y = 0.9;
playerMesh.castShadow = true;
scene.add(playerMesh);

// Primary Semicircle Slash Effect (180 degrees in front of player)
const semiGeo = new THREE.RingGeometry(0.9, 2.4, 24, 1, Math.PI, Math.PI);
semiGeo.rotateX(-Math.PI / 2); // Lies on XZ plane facing +Z
const semiRing = new THREE.Mesh(
    semiGeo,
    new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide, transparent: true, opacity: 0 })
);
semiRing.position.y = 0.12;
scene.add(semiRing);

// Hold-Primary Full Circle Spin Effect (360 degrees around player)
const attackRing = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 2.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide, transparent: true, opacity: 0 })
);
attackRing.rotation.x = -Math.PI / 2;
attackRing.position.y = 0.1;
scene.add(attackRing);

// Cone Blast Visual Effect (for Heatblast Hold-F, Ghostfreak Scare, Blitzwolfer, Eye Guy)
const coneGeo = new THREE.ConeGeometry(2.6, 6.0, 24, 1, true);
coneGeo.translate(0, -3.0, 0);
coneGeo.rotateX(-Math.PI / 2);
const coneMat = new THREE.MeshBasicMaterial({
    color: 0xff5722,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
});
const coneMesh = new THREE.Mesh(coneGeo, coneMat);
scene.add(coneMesh);

// Tether / Vine Visual Line (for Wildvine & Snare-oh fixed-anchor swing)
const vineMat = new THREE.LineBasicMaterial({ color: 0x27ae60 });
const vinePoints = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 14, 0)];
const vineGeo = new THREE.BufferGeometry().setFromPoints(vinePoints);
const vineLine = new THREE.Line(vineGeo, vineMat);
vineLine.visible = false;
scene.add(vineLine);

// Temporary Visuals & Persistent Hazard Zones
let tempVisuals = [];
let hazardZones = []; // Persistent ground zones (Diamondhead 4s field, XLR8 rapid-hit flurry)


function spawnDiamondSpikes(centerPos, radius, duration = 35, aroundPlayer = false) {
    const spikeGeo = new THREE.ConeGeometry(0.32, 1.8, 5);
    const spikeMat = new THREE.MeshStandardMaterial({
        color: 0x00ffff,
        emissive: 0x008888,
        roughness: 0.2
    });

    const count = 14;
    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const dist = aroundPlayer
            ? (1.2 + Math.random() * (radius - 1.2))
            : (Math.random() * (radius * 0.88));
        const spike = new THREE.Mesh(spikeGeo, spikeMat);
        spike.position.set(
            centerPos.x + Math.cos(angle) * dist,
            0.85,
            centerPos.z + Math.sin(angle) * dist
        );
        spike.rotation.z = (Math.random() - 0.5) * 0.45;
        spike.rotation.x = (Math.random() - 0.5) * 0.45;
        spike.castShadow = true;
        scene.add(spike);
        tempVisuals.push({ mesh: spike, life: duration });
    }
}

function spawnTemporaryRing(pos, radius, colorHex = 0xf1c40f, isSemi = false, rotY = 0) {
    const geo = isSemi ? semiGeo : new THREE.RingGeometry(1.0, 2.2, 24);
    const ring = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    if (!isSemi) ring.rotation.x = -Math.PI / 2;
    else ring.rotation.y = rotY;

    ring.position.set(pos.x, 0.11, pos.z);
    const s = radius / 2.3;
    ring.scale.set(s, s, s);
    scene.add(ring);
    tempVisuals.push({ mesh: ring, life: 14 });
}

function createHazardZone({ pos, radius, duration, tickRate, dmg, knockback, colorHex, withCrystals = false }) {
    const circleGeo = new THREE.CircleGeometry(radius, 32);
    circleGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(circleGeo, mat);
    mesh.position.set(pos.x, 0.08, pos.z);
    scene.add(mesh);

    if (withCrystals) {
        spawnDiamondSpikes(pos, radius, duration, false);
    }

    hazardZones.push({
        mesh: mesh,
        pos: pos.clone(),
        radius: radius,
        life: duration,
        maxLife: duration,
        tickRate: tickRate,
        tickTimer: 0,
        dmg: dmg,
        knockback: knockback
    });
}

// 5. Complete Roster (19 Aliens)
// Primary (E tap) = Semicircle melee | Hold Primary (E hold) = Full circle spin/burst | Secondary (F) = Unique power
const ALIENS = [
    {
        id: 'fourarms', name: 'Four Arms', color: 0xe74c3c, scale: [1.6, 1.5, 1.6], speed: 0.13,
        primaryDmg: 2, primaryRange: 3.4, spinDmg: 3, spinRange: 4.6, spinAnim: true,
        secondaryType: 'boulder',
        desc: 'E: Fist | Hold E: Spin | F: Throw Giant Boulder'
    },
    {
        id: 'heatblast', name: 'Heatblast', color: 0xe67e22, scale: [1.1, 1.15, 1.1], speed: 0.16,
        primaryDmg: 2, primaryRange: 3.0, spinDmg: 2, spinRange: 4.2, spinAnim: true, primaryColor: 0xff5722,
        secondaryType: 'cone_hold', coneColor: 0xff5722, canFly: true,
        desc: 'E: Fire Fist | Hold E: Fire Spin | Hold F: Flame Cone | SPACE: Fly'
    },
    {
        id: 'xlr8', name: 'XLR8', color: 0x3498db, scale: [0.95, 1.1, 1.2], speed: 0.30,
        primaryDmg: 1, primaryRange: 2.8, spinDmg: 2, spinRange: 3.8, spinAnim: true, primaryColor: 0x3498db,
        secondaryType: 'xlr8_flurry',
        desc: 'E: Tail Slash | Hold E: Spin | F: Speed-Flurry Zone | Passive: Slows Foes'
    },
    {
        id: 'diamondhead', name: 'Diamondhead', color: 0x1abc9c, scale: [1.3, 1.3, 1.3], speed: 0.14,
        primaryDmg: 2, primaryRange: 3.1, spinDmg: 3, spinRange: 4.4, spinAnim: false, spinCrystals: true, primaryColor: 0x00ffff,
        secondaryType: 'diamond_field',
        desc: 'E: Crystal Slash | Hold E: Crystal Ring | F: 4s Crystal Hazard Zone'
    },
    {
        id: 'stinkfly', name: 'Stinkfly', color: 0x8bc34a, scale: [1.2, 0.9, 1.4], speed: 0.18,
        primaryDmg: 1, primaryRange: 2.8, spinDmg: 2, spinRange: 3.8, spinAnim: true, primaryColor: 0xcddc39,
        secondaryType: 'boulder', canFly: true,
        desc: 'E: Fist | Hold E: Spin | F: Throw Boulder | SPACE: Fly'
    },
    {
        id: 'ghostfreak', name: 'Ghostfreak', color: 0x9b59b6, scale: [1.05, 1.3, 1.05], speed: 0.17,
        primaryDmg: 1, primaryRange: 2.8, spinDmg: 2, spinRange: 4.0, spinAnim: true, primaryColor: 0x9b59b6,
        secondaryType: 'cone', coneColor: 0x8e44ad,
        desc: 'E: Claw | Hold E: Spin | F: Scare Cone | SHIFT: Intangibility'
    },
    {
        id: 'cannonbolt', name: 'Cannonbolt', color: 0xf1c40f, scale: [1.4, 1.0, 1.4], speed: 0.16,
        primaryDmg: 2, primaryRange: 3.0, spinDmg: 2, spinRange: 4.2, spinAnim: true,
        secondaryType: 'projectile', projColor: 0xf1c40f,
        desc: 'E: Slam | Hold E: Spin | F: Energy Shot | SHIFT: Roll & Crush'
    },
    {
        id: 'wildvine', name: 'Wildvine', color: 0x27ae60, scale: [1.1, 1.35, 1.1], speed: 0.15,
        primaryDmg: 1, primaryRange: 3.5, spinDmg: 2, spinRange: 4.8, spinAnim: true, primaryColor: 0x27ae60,
        secondaryType: 'projectile', projColor: 0x2ecc71, canSwing: true, tetherColor: 0x27ae60,
        desc: 'E: Vine Whip | Hold E: Vine Spin | F: Seed Bomb | SHIFT: Sky-Swing'
    },
    {
        id: 'upgrade', name: 'Upgrade', color: 0x00ff66, scale: [1.1, 1.2, 1.1], speed: 0.17,
        primaryDmg: 1, primaryRange: 2.8, spinDmg: 2, spinRange: 3.8, spinAnim: true, primaryColor: 0x00ff66,
        secondaryType: 'upgrade_possess',
        desc: 'E: Fist | Hold E: Spin | F: Possess Box / Box Attack | SHIFT: Exit'
    },
    {
        id: 'upchuck', name: 'Upchuck', color: 0x58d68d, scale: [0.9, 0.85, 0.9], speed: 0.16,
        primaryDmg: 1, primaryRange: 2.6, spinDmg: 2, spinRange: 3.6, spinAnim: true,
        secondaryType: 'upchuck_swallow',
        desc: 'E: Fist | Hold E: Spin | F: Swallow Enemy | SHIFT: Spit Huge AoE'
    },
    {
        id: 'ditto', name: 'Ditto', color: 0xecf0f1, scale: [0.85, 0.9, 0.85], speed: 0.20,
        primaryDmg: 1, primaryRange: 2.8, spinDmg: 2, spinRange: 3.6, spinAnim: true,
        secondaryType: 'ditto_burst',
        desc: 'E: Fist | Hold E: Spin (Clones copy!) | F: Clone Dash | SHIFT: Clone'
    },
    {
        id: 'snareoh', name: 'Snare-oh', color: 0xd4ac0d, scale: [1.0, 1.4, 1.0], speed: 0.16,
        primaryDmg: 1, primaryRange: 3.6, spinDmg: 2, spinRange: 4.8, spinAnim: true, primaryColor: 0xf4d03f,
        secondaryType: 'projectile', projColor: 0xf4d03f, canSwing: true, tetherColor: 0xf4d03f,
        desc: 'E: Bandage Whip | Hold E: Spin | F: Curse Bolt | SHIFT: Swing'
    },
    {
        id: 'ripjaws', name: 'Ripjaws', color: 0x2980b9, scale: [1.05, 1.25, 1.1], speed: 0.21,
        primaryDmg: 2, primaryRange: 2.9, spinDmg: 3, spinRange: 3.8, spinAnim: true,
        secondaryType: 'projectile', projColor: 0x3498db,
        desc: 'E: Bite | Hold E: Tail Spin | F: Hydro Jet'
    },
    {
        id: 'wildmutt', name: 'Wildmutt', color: 0xd35400, scale: [1.3, 0.85, 1.4], speed: 0.23,
        primaryDmg: 2, primaryRange: 2.9, spinDmg: 2, spinRange: 3.9, spinAnim: true,
        secondaryType: 'cone', coneColor: 0xe67e22,
        desc: 'E: Claw | Hold E: Spin | F: Sonic Roar Cone'
    },
    {
        id: 'greymatter', name: 'Grey Matter', color: 0x95a5a6, scale: [0.45, 0.45, 0.45], speed: 0.22,
        primaryDmg: 1, primaryRange: 2.2, spinDmg: 1, spinRange: 3.0, spinAnim: false,
        secondaryType: 'projectile', projColor: 0x2ecc71,
        desc: 'E: Strike | Hold E: Pulse | F: Galvan Pulse Shot'
    },
    {
        id: 'blitzwolfer', name: 'Blitzwolfer', color: 0x7f8c8d, scale: [1.2, 1.25, 1.2], speed: 0.20,
        primaryDmg: 2, primaryRange: 3.0, spinDmg: 2, spinRange: 4.0, spinAnim: true,
        secondaryType: 'cone', coneColor: 0x2ecc71,
        desc: 'E: Claw | Hold E: Spin | F: Ultrasonic Howl Cone'
    },
    {
        id: 'frankenstrike', name: 'Frankenstrike', color: 0x5d6d7e, scale: [1.5, 1.45, 1.5], speed: 0.13,
        primaryDmg: 2, primaryRange: 3.2, spinDmg: 3, spinRange: 4.4, spinAnim: false, primaryColor: 0x3498db,
        secondaryType: 'projectile', projColor: 0x3498db,
        desc: 'E: Fist | Hold E: Lightning Ring | F: Electromagnetic Bolt'
    },
    {
        id: 'eyeguy', name: 'Eye Guy', color: 0xf5b041, scale: [1.2, 1.2, 1.2], speed: 0.16,
        primaryDmg: 1, primaryRange: 2.8, spinDmg: 2, spinRange: 4.0, spinAnim: false, primaryColor: 0xf1c40f,
        secondaryType: 'cone', coneColor: 0xf1c40f,
        desc: 'E: Fist | Hold E: 360° Eye Burst | F: Wide Energy Cone'
    },
    {
        id: 'waybig', name: 'Way Big', color: 0xc0392b, scale: [2.6, 2.8, 2.6], speed: 0.11,
        primaryDmg: 3, primaryRange: 5.5, spinDmg: 4, spinRange: 7.5, spinAnim: true,
        secondaryType: 'cone', coneColor: 0x00ffff,
        desc: 'E: Giant Fist | Hold E: Cosmic Spin | F: Cosmic Ray Cone'
    }
];

// Populate Omnitrix Grid UI
const alienGridEl = document.getElementById('alien-grid');
ALIENS.forEach((alien, idx) => {
    const card = document.createElement('div');
    card.className = 'alien-card' + (idx === 0 ? ' selected' : '');
    const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
    card.innerHTML = `
        <div class="alien-dot" style="background: ${hexColor};"></div>
        <strong>${alien.name}</strong>
        <p>${alien.desc}</p>
    `;
    card.addEventListener('mouseenter', () => updateMenuSelection(idx));
    card.addEventListener('click', () => confirmTransformation(idx));
    alienGridEl.appendChild(card);
});
const alienCards = document.querySelectorAll('.alien-card');

// Constants & Game State
const MAX_ALIEN_DURATION = 2700; // 45 seconds
const MAX_COOLDOWN = 600;        // 10 seconds full recharge
const DITTO_CLONE_COST = 240;    // 4 seconds per clone
const MAX_DITTO_CLONES = 4;
const HOLD_THRESHOLD = 60;       // Frames (1s) holding E/LeftClick to trigger Hold Primary Spin

const state = {
    speed: 0.16,
    velocityY: 0,
    isGrounded: true,
    activeAlien: null,
    alienTimer: 0,
    cooldown: 0,
    menuOpen: false,
    selectedIndex: 0,
    // Primary vs Hold Primary tracking
    primaryHeld: false,
    primaryHoldFrames: 0,
    primaryHoldTriggered: false,
    // Secondary Hold tracking (for Heatblast continuous cone)
    secondaryHeld: false,
    // Visual Attack Timers
    semiTimer: 0,
    spinRingTimer: 0,
    spinVisualFrames: 0,
    coneTimer: 0,
    score: 0,
    // Special Alien States (SHIFT)
    isRolling: false,
    rollHitCooldown: 0,
    swingPhase: 'none',
    swingTimer: 0,
    swingAnchor: new THREE.Vector3(),
    swingRadius: 0,
    swingDir: new THREE.Vector3(),
    isIntangible: false,
    possessedObject: null,
    swallowedCount: 0
};

// Charge Indicator Ring (shows hold progress around player)
const chargeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 2.4, 32),
    new THREE.MeshBasicMaterial({ color: 0x2ecc71, side: THREE.DoubleSide, transparent: true, opacity: 0 })
);
chargeRing.rotation.x = -Math.PI / 2;
chargeRing.position.y = 0.13;
scene.add(chargeRing);

// Ditto Clones Management
let dittoClones = [];
const CLONE_OFFSETS = [
    new THREE.Vector3(-2.0, 0, -1.2),
    new THREE.Vector3(2.0, 0, -1.2),
    new THREE.Vector3(-3.2, 0, 1.0),
    new THREE.Vector3(3.2, 0, 1.0)
];

function spawnDittoClone() {
    if (dittoClones.length >= MAX_DITTO_CLONES) return;
    if (state.alienTimer <= DITTO_CLONE_COST + 30) return;

    state.alienTimer -= DITTO_CLONE_COST;

    const cloneMat = new THREE.MeshStandardMaterial({
        color: 0xecf0f1,
        emissive: 0x113322
    });
    const cloneMesh = new THREE.Mesh(boxGeo, cloneMat);
    cloneMesh.scale.set(0.85, 0.9, 0.85);
    cloneMesh.castShadow = true;

    const offset = CLONE_OFFSETS[dittoClones.length];
    cloneMesh.position.copy(playerMesh.position).add(offset);
    scene.add(cloneMesh);

    dittoClones.push({
        mesh: cloneMesh,
        offset: offset
    });

    spawnTemporaryRing(cloneMesh.position, 2.2, 0x2ecc71, false);
    updateExtraStatus();
}

function clearDittoClones() {
    dittoClones.forEach(c => scene.remove(c.mesh));
    dittoClones = [];
}

// Interactive Objects for Upgrade
let interactiveObjects = [];

function spawnUpgradeObjects() {
    clearUpgradeObjects();
    const configs = [
        { size: 1.0, type: 'ranged' },
        { size: 1.4, type: 'ranged' },
        { size: 2.3, type: 'melee' },
        { size: 2.8, type: 'melee' }
    ];

    configs.forEach((cfg, i) => {
        const geo = new THREE.BoxGeometry(cfg.size, cfg.size, cfg.size);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x34495e,
            emissive: 0x004422,
            roughness: 0.3,
            metalness: 0.7
        });
        const mesh = new THREE.Mesh(geo, mat);
        const angle = (i / configs.length) * Math.PI * 2 + 0.5;
        mesh.position.set(Math.cos(angle) * 10, cfg.size / 2, Math.sin(angle) * 10);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);

        interactiveObjects.push({
            mesh: mesh,
            size: cfg.size,
            combatMode: cfg.type,
            originalColor: 0x34495e
        });
    });
}

function clearUpgradeObjects() {
    if (state.possessedObject) exitPossessedObject();
    interactiveObjects.forEach(obj => scene.remove(obj.mesh));
    interactiveObjects = [];
}

function possessObject(obj) {
    state.possessedObject = obj;
    playerMesh.visible = false;
    obj.mesh.material.color.setHex(0x00ff66);
    obj.mesh.material.emissive.setHex(0x00aa44);
    state.speed = obj.combatMode === 'melee' ? 0.13 : 0.18;
    abilityHintEl.innerText = `POSSESSED (${obj.combatMode.toUpperCase()}) - E: Spin | F: ${obj.combatMode === 'melee' ? 'Slam' : 'Laser'} | SHIFT: Exit`;
}

function exitPossessedObject() {
    if (!state.possessedObject) return;
    const obj = state.possessedObject;
    obj.mesh.material.color.setHex(obj.originalColor);
    obj.mesh.material.emissive.setHex(0x004422);

    playerMesh.position.set(obj.mesh.position.x + obj.size + 0.8, 0.9 * playerMesh.scale.y, obj.mesh.position.z);
    playerMesh.visible = true;
    state.possessedObject = null;

    if (state.activeAlien && state.activeAlien.id === 'upgrade') {
        state.speed = state.activeAlien.speed;
        abilityHintEl.innerText = state.activeAlien.desc;
    }
}

// DOM References
const scoreEl = document.getElementById('score');
const formNameEl = document.getElementById('form-name');
const omnitrixEl = document.getElementById('omnitrix');
const abilityHintEl = document.getElementById('ability-hint');
const extraStatusEl = document.getElementById('extra-status');
const menuEl = document.getElementById('omnitrix-menu');

function updateExtraStatus() {
    if (state.activeAlien && state.activeAlien.id === 'upchuck') {
        extraStatusEl.innerText = `Swallowed: ${state.swallowedCount} / 5 (F: Swallow | SHIFT: Spit AoE)`;
    } else if (state.activeAlien && state.activeAlien.id === 'ditto') {
        extraStatusEl.innerText = `Clones: ${dittoClones.length} / ${MAX_DITTO_CLONES} (${dittoClones.length + 1}x Attacks! SHIFT: Clone)`;
    } else {
        extraStatusEl.innerText = '';
    }
}

// Input Handling
const keys = {};

window.addEventListener('blur', () => {
    for (let k in keys) keys[k] = false;
    state.primaryHeld = false;
    state.secondaryHeld = false;
    if (state.isIntangible) releaseGhostfreakPhase();
    state.isRolling = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
    }

    if (state.menuOpen) {
        const cols = 4;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
            updateMenuSelection((state.selectedIndex + 1) % ALIENS.length);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
            updateMenuSelection((state.selectedIndex - 1 + ALIENS.length) % ALIENS.length);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
            updateMenuSelection((state.selectedIndex + cols) % ALIENS.length);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
            updateMenuSelection((state.selectedIndex - cols + ALIENS.length) % ALIENS.length);
        } else if (e.code === 'Enter' || e.code === 'Space') {
            confirmTransformation(state.selectedIndex);
        } else if (e.code === 'KeyQ' || e.code === 'Escape') {
            toggleOmnitrixMenu(false);
        }
        return;
    }

    const wasPressed = keys[e.code];
    keys[e.code] = true;

    // Q: Transform OR Early Revert
    if (e.code === 'KeyQ' && !wasPressed) {
        if (state.activeAlien) {
            revertToBen(true);
        } else if (state.cooldown <= 0) {
            toggleOmnitrixMenu(true);
        }
    }

    // E: Start Primary / Hold Primary
    if (e.code === 'KeyE' && !wasPressed) {
        startPrimaryInput();
    }

    // F: Secondary Attack
    if (e.code === 'KeyF' && !wasPressed) {
        state.secondaryHeld = true;
        triggerSecondaryAttack();
    }

    // SHIFT: Special Movement / Utility (Never switches to F)
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !wasPressed) {
        handleShiftPress();
    }

    // SPACE: Jump
    if (e.code === 'Space' && state.isGrounded && !state.possessedObject && state.swingPhase === 'none') {
        state.velocityY = 0.28;
        state.isGrounded = false;
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;

    if (e.code === 'KeyE') {
        releasePrimaryInput();
    }

    if (e.code === 'KeyF') {
        state.secondaryHeld = false;
    }

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        handleShiftRelease();
    }
});

// Mouse Support: Left Click = Primary (E), Right Click = Secondary (F)
renderer.domElement.addEventListener('mousedown', (e) => {
    if (state.menuOpen) return;
    if (e.button === 0) {
        startPrimaryInput();
    } else if (e.button === 2) {
        state.secondaryHeld = true;
        triggerSecondaryAttack();
    }
});

renderer.domElement.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
        releasePrimaryInput();
    } else if (e.button === 2) {
        state.secondaryHeld = false;
    }
});

function startPrimaryInput() {
    state.primaryHeld = true;
    state.primaryHoldFrames = 0;
    state.primaryHoldTriggered = false;
}

function releasePrimaryInput() {
    if (state.primaryHeld && !state.primaryHoldTriggered) {
        // Released quickly -> Execute Standard Semicircle Primary Attack!
        triggerPrimarySemicircle();
    }
    state.primaryHeld = false;
    state.primaryHoldFrames = 0;
    state.primaryHoldTriggered = false;
}

function handleShiftPress() {
    if (!state.activeAlien) return;
    const id = state.activeAlien.id;

    if (id === 'ditto') {
        spawnDittoClone();
        return;
    }

    if (id === 'upgrade' && state.possessedObject) {
        exitPossessedObject();
        return;
    }

    if (id === 'upchuck' && state.swallowedCount > 0) {
        triggerUpchuckSpit();
        return;
    }

    if (id === 'cannonbolt') {
        state.isRolling = true;
        playerMesh.geometry = sphereGeo;
        playerMesh.scale.set(1.25, 1.25, 1.25);
        return;
    }

    if (state.activeAlien.canSwing && state.swingPhase === 'none') {
        state.swingPhase = 'jumping';
        state.swingTimer = 14;
        state.velocityY = 0.34;
        state.isGrounded = false;
        vineMat.color.setHex(state.activeAlien.tetherColor || 0x27ae60);
        return;
    }

    if (id === 'ghostfreak') {
        state.isIntangible = true;
        playerMat.opacity = 0.32;
        playerMat.color.setHex(0xd2b4de);
    }
}

function handleShiftRelease() {
    if (!state.activeAlien) return;
    const id = state.activeAlien.id;

    if (id === 'cannonbolt' && state.isRolling) {
        state.isRolling = false;
        playerMesh.geometry = boxGeo;
        playerMesh.scale.set(...state.activeAlien.scale);
    }

    if (id === 'ghostfreak' && state.isIntangible) {
        releaseGhostfreakPhase();
    }
}

function releaseGhostfreakPhase() {
    state.isIntangible = false;
    playerMat.opacity = 1.0;
    if (state.activeAlien && state.activeAlien.id === 'ghostfreak') {
        playerMat.color.setHex(state.activeAlien.color);
    }

    attackRing.material.color.setHex(0x9b59b6);
    attackRing.material.opacity = 0.95;
    attackRing.scale.set(2.0, 2.0, 1);
    state.spinRingTimer = 18;

    for (let i = enemies.length - 1; i >= 0; i--) {
        const dist = playerMesh.position.distanceTo(enemies[i].mesh.position);
        if (dist <= 4.8) {
            damageEnemy(i, 3, 2.4);
        }
    }
}

function updateMenuSelection(index) {
    state.selectedIndex = index;
    alienCards.forEach((c, i) => {
        c.classList.toggle('selected', i === index);
        if (i === index) c.scrollIntoView({ block: 'nearest' });
    });
}

function toggleOmnitrixMenu(open) {
    state.menuOpen = open;
    menuEl.style.display = open ? 'block' : 'none';
    for (let k in keys) keys[k] = false;
    state.primaryHeld = false;
    state.secondaryHeld = false;
}

function confirmTransformation(index) {
    const alien = ALIENS[index];
    state.activeAlien = alien;
    state.alienTimer = MAX_ALIEN_DURATION;
    state.speed = alien.speed;
    state.swallowedCount = 0;
    clearDittoClones();

    playerMesh.geometry = boxGeo;
    playerMesh.scale.set(...alien.scale);
    playerMat.color.setHex(alien.color);
    playerMat.opacity = 1.0;
    attackRing.material.color.setHex(0xf1c40f);

    const hexColor = '#' + alien.color.toString(16).padStart(6, '0');
    formNameEl.innerText = `Form: ${alien.name}`;
    formNameEl.style.color = hexColor;
    abilityHintEl.innerText = alien.desc;
    updateExtraStatus();

    if (alien.id === 'upgrade') {
        spawnUpgradeObjects();
    } else {
        clearUpgradeObjects();
    }

    toggleOmnitrixMenu(false);
}

function revertToBen(earlyRevert = false) {
    const remainingRatio = Math.max(0, state.alienTimer / MAX_ALIEN_DURATION);
    if (earlyRevert) {
        state.cooldown = Math.max(60, Math.round(MAX_COOLDOWN * (1 - remainingRatio)));
    } else {
        state.cooldown = MAX_COOLDOWN;
    }

    clearUpgradeObjects();
    clearDittoClones();
    state.isRolling = false;
    state.swingPhase = 'none';
    vineLine.visible = false;
    state.isIntangible = false;
    state.swallowedCount = 0;
    state.secondaryHeld = false;

    state.activeAlien = null;
    state.alienTimer = 0;
    state.speed = 0.16;

    playerMesh.visible = true;
    playerMesh.geometry = boxGeo;
    playerMesh.scale.set(1, 1, 1);
    playerMat.color.setHex(0x2ecc71);
    playerMat.opacity = 1.0;
    attackRing.material.color.setHex(0xf1c40f);

    formNameEl.innerText = "Form: Ben Tennyson";
    formNameEl.style.color = "#aaa";
    abilityHintEl.innerText = "E: Fist | Hold E: Spin";
    updateExtraStatus();
}

// =========================================================================
// 1. PRIMARY ATTACK (E Tap -> Frontal Semicircle 180° Melee)
// =========================================================================
function triggerPrimarySemicircle() {
    const alien = state.activeAlien;
    const damage = alien ? alien.primaryDmg : 1;
    const range = alien ? alien.primaryRange : 2.7;
    const color = (alien && alien.primaryColor) ? alien.primaryColor : 0xf1c40f;

    const activeMesh = state.possessedObject ? state.possessedObject.mesh : playerMesh;
    const effectiveRange = state.possessedObject ? (state.possessedObject.size + 2.2) : range;

    // Show Semicircle visual oriented in front of player
    semiRing.material.color.setHex(color);
    semiRing.material.opacity = 0.9;
    const s = effectiveRange / 2.3;
    semiRing.scale.set(s, s, s);
    state.semiTimer = 14;

    const forward = new THREE.Vector3(
        Math.sin(activeMesh.rotation.y),
        0,
        Math.cos(activeMesh.rotation.y)
    ).normalize();

    // Hit enemies within radius AND in the front 180-degree semicircle (dot >= 0)
    for (let i = enemies.length - 1; i >= 0; i--) {
        const toEnemy = new THREE.Vector3().subVectors(enemies[i].mesh.position, activeMesh.position);
        toEnemy.y = 0;
        const dist = toEnemy.length();
        if (dist <= effectiveRange) {
            if (dist < 0.01 || forward.dot(toEnemy.normalize()) >= -0.1) {
                damageEnemy(i, damage, 1.6, activeMesh.position);
            }
        }
    }

    // Ditto clones also perform semicircle primary!
    if (alien && alien.id === 'ditto' && dittoClones.length > 0) {
        dittoClones.forEach(clone => {
            spawnTemporaryRing(clone.mesh.position, range, 0x2ecc71, true, clone.mesh.rotation.y);
            for (let i = enemies.length - 1; i >= 0; i--) {
                const toEnemy = new THREE.Vector3().subVectors(enemies[i].mesh.position, clone.mesh.position);
                toEnemy.y = 0;
                const dist = toEnemy.length();
                if (dist <= range && (dist < 0.01 || forward.dot(toEnemy.normalize()) >= -0.1)) {
                    damageEnemy(i, damage, 1.3, clone.mesh.position);
                }
            }
        });
    }
}

// =========================================================================
// 2. HOLD PRIMARY ATTACK (E Hold -> Full 360° Circle Spin / Crystal Ring)
// =========================================================================
function triggerHoldPrimarySpin() {
    const alien = state.activeAlien;
    const damage = alien ? alien.spinDmg : 2;
    const range = alien ? alien.spinRange : 3.8;
    const color = (alien && alien.primaryColor) ? alien.primaryColor : 0xf1c40f;
    const shouldSpinAnim = alien ? alien.spinAnim : true;

    const activeMesh = state.possessedObject ? state.possessedObject.mesh : playerMesh;
    const effectiveRange = state.possessedObject ? (state.possessedObject.size + 3.0) : range;

    // Spin character mesh visually if alien uses spin animation
    if (shouldSpinAnim && !state.possessedObject) {
        state.spinVisualFrames = 18;
    }

    // Diamondhead spawns a ring of crystals around himself without spinning
    if (alien && alien.spinCrystals) {
        spawnDiamondSpikes(activeMesh.position, effectiveRange, 32, true);
    }

    attackRing.material.color.setHex(color);
    attackRing.material.opacity = 0.9;
    const ringScale = effectiveRange / 2.3;
    attackRing.scale.set(ringScale, ringScale, 1);
    state.spinRingTimer = 18;

    for (let i = enemies.length - 1; i >= 0; i--) {
        const dist = activeMesh.position.distanceTo(enemies[i].mesh.position);
        if (dist <= effectiveRange) {
            damageEnemy(i, damage, 2.2, activeMesh.position);
        }
    }

    // Ditto clones also perform 360° spin!
    if (alien && alien.id === 'ditto' && dittoClones.length > 0) {
        dittoClones.forEach(clone => {
            spawnTemporaryRing(clone.mesh.position, range, 0x2ecc71, false);
            for (let i = enemies.length - 1; i >= 0; i--) {
                const dist = clone.mesh.position.distanceTo(enemies[i].mesh.position);
                if (dist <= range) {
                    damageEnemy(i, damage, 1.8, clone.mesh.position);
                }
            }
        });
    }
}

// =========================================================================
// 3. SECONDARY ATTACK (F or Right Click -> Unique Alien Power)
// =========================================================================
let projectiles = [];
let enemies = [];
const smallProjGeo = new THREE.SphereGeometry(0.35, 12, 12);
const boulderGeo = new THREE.DodecahedronGeometry(0.85, 0); // Large rock projectile for Four Arms & Stinkfly

function fireConeTick(colorHex, range, dmg, knockback) {
    coneMat.color.setHex(colorHex);
    coneMat.opacity = 0.78;
    state.coneTimer = 12;

    const forward = new THREE.Vector3(
        Math.sin(playerMesh.rotation.y),
        0,
        Math.cos(playerMesh.rotation.y)
    ).normalize();

    const maxAngle = Math.PI / 4;

    for (let i = enemies.length - 1; i >= 0; i--) {
        const toEnemy = new THREE.Vector3().subVectors(enemies[i].mesh.position, playerMesh.position);
        toEnemy.y = 0;
        const dist = toEnemy.length();

        if (dist <= range && dist > 0.01) {
            toEnemy.normalize();
            if (forward.angleTo(toEnemy) <= maxAngle) {
                damageEnemy(i, dmg, knockback);
            }
        }
    }
}

function triggerSecondaryAttack() {
    const alien = state.activeAlien;
    if (!alien) {
        // Ben Tennyson has no secondary power -> fallback to primary semicircle
        triggerPrimarySemicircle();
        return;
    }

    const type = alien.secondaryType;

    // A. FOUR ARMS & STINKFLY: Throw Giant Boulder Projectile
    if (type === 'boulder') {
        const rockMat = new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.9 });
        const rock = new THREE.Mesh(boulderGeo, rockMat);
        rock.position.copy(playerMesh.position);
        rock.position.y += 0.4;
        rock.castShadow = true;

        const forward = new THREE.Vector3(
            Math.sin(playerMesh.rotation.y),
            0,
            Math.cos(playerMesh.rotation.y)
        ).normalize();

        projectiles.push({
            mesh: rock,
            dir: forward,
            speed: 0.34,
            life: 95,
            dmg: 4,
            hitRadius: 1.7,
            isBoulder: true
        });
        scene.add(rock);
        return;
    }

    // B. HEATBLAST: Continuous Holdable Fire Cone
    if (type === 'cone_hold') {
        fireConeTick(alien.coneColor || 0xff5722, 6.8, 2, 1.4);
        return;
    }

    // C. XLR8: Frontal Super-Speed Flurry Circle (hits all enemies inside rapidly!)
    if (type === 'xlr8_flurry') {
        const center = new THREE.Vector3(
            playerMesh.position.x,
            0.08,
            playerMesh.position.z
        );
        createHazardZone({
            pos: center,
            radius: 7.8,      // size
            duration: 75,     // 1.25s rapid-fire flurry
            tickRate: 10,     // Strikes every 10 frames!
            dmg: 1,
            knockback: 0.3,
            colorHex: 0x3498db,
            withCrystals: false
        });
        return;
    }

    // D. DIAMONDHEAD: 4-Second Persistent Crystal Hazard Zone in Front
    if (type === 'diamond_field') {
        const forward = new THREE.Vector3(
            Math.sin(playerMesh.rotation.y),
            0,
            Math.cos(playerMesh.rotation.y)
        ).normalize();
        const center = new THREE.Vector3(
            playerMesh.position.x + forward.x * 4.5,
            0.08,
            playerMesh.position.z + forward.z * 4.5
        );
        createHazardZone({
            pos: center,
            radius: 3.8,
            duration: 240,    // Lasts full 4 seconds (240 frames at 60fps)!
            tickRate: 30,     // Damages enemies inside every 0.5s
            dmg: 2,
            knockback: 0.8,
            colorHex: 0x00ffff,
            withCrystals: true
        });
        return;
    }

    // E. GHOSTFREAK ("Scare" Cone), BLITZWOLFER, EYE GUY, WILDMUTT, WAY BIG: Cone Attack
    if (type === 'cone') {
        fireConeTick(alien.coneColor || 0x8e44ad, 6.5, 2, 2.2);
        return;
    }

    // F. UPGRADE: Possess Nearby Box or Fire Possessed Attack
    if (type === 'upgrade_possess') {
        if (!state.possessedObject) {
            let nearest = null;
            let bestDist = 3.4;
            for (const obj of interactiveObjects) {
                const d = playerMesh.position.distanceTo(obj.mesh.position);
                if (d < bestDist) {
                    bestDist = d;
                    nearest = obj;
                }
            }
            if (nearest) possessObject(nearest);
        } else {
            const obj = state.possessedObject;
            if (obj.combatMode === 'ranged') {
                const projMat = new THREE.MeshBasicMaterial({ color: 0x00ff66 });
                const proj = new THREE.Mesh(smallProjGeo, projMat);
                proj.position.copy(obj.mesh.position);
                proj.position.y += 0.2;

                const forward = new THREE.Vector3(
                    Math.sin(obj.mesh.rotation.y),
                    0,
                    Math.cos(obj.mesh.rotation.y)
                ).normalize();

                projectiles.push({ mesh: proj, dir: forward, speed: 0.42, life: 90, dmg: 2, hitRadius: 1.3 });
                scene.add(proj);
            } else {
                attackRing.material.color.setHex(0x00ff66);
                attackRing.material.opacity = 0.9;
                const hitRadius = obj.size + 3.2;
                attackRing.scale.set(hitRadius / 2.2, hitRadius / 2.2, 1);
                state.spinRingTimer = 16;

                for (let i = enemies.length - 1; i >= 0; i--) {
                    const dist = obj.mesh.position.distanceTo(enemies[i].mesh.position);
                    if (dist <= hitRadius) {
                        damageEnemy(i, 3, 2.5, obj.mesh.position);
                    }
                }
            }
        }
        return;
    }

    // G. UPCHUCK: Swallow Enemy with F (Spit with SHIFT)
    if (type === 'upchuck_swallow') {
        if (state.swallowedCount >= 5) return;

        const forward = new THREE.Vector3(
            Math.sin(playerMesh.rotation.y),
            0,
            Math.cos(playerMesh.rotation.y)
        ).normalize();

        let targetIdx = -1;
        let bestDist = 4.8;

        for (let i = 0; i < enemies.length; i++) {
            const toEnemy = new THREE.Vector3().subVectors(enemies[i].mesh.position, playerMesh.position);
            toEnemy.y = 0;
            const dist = toEnemy.length();
            if (dist < bestDist && dist > 0.01) {
                toEnemy.normalize();
                if (forward.angleTo(toEnemy) <= Math.PI / 3) {
                    bestDist = dist;
                    targetIdx = i;
                }
            }
        }

        if (targetIdx !== -1) {
            const tongueGeo = new THREE.BufferGeometry().setFromPoints([
                playerMesh.position.clone(),
                enemies[targetIdx].mesh.position.clone()
            ]);
            const tongueLine = new THREE.Line(tongueGeo, new THREE.LineBasicMaterial({ color: 0xff69b4 }));
            scene.add(tongueLine);
            tempVisuals.push({ mesh: tongueLine, life: 10 });

            scene.remove(enemies[targetIdx].mesh);
            enemies.splice(targetIdx, 1);
            state.swallowedCount++;
            updateExtraStatus();
        }
        return;
    }

    // H. DITTO: Clone Coordinated Dash Strike
    if (type === 'ditto_burst') {
        triggerHoldPrimarySpin();
        return;
    }

    // I. STANDARD RANGED PROJECTILE (Cannonbolt, Wildvine, Snare-oh, Ripjaws, Grey Matter, Frankenstrike)
    if (type === 'projectile') {
        const projMat = new THREE.MeshBasicMaterial({ color: alien.projColor || 0x2ecc71 });
        const proj = new THREE.Mesh(smallProjGeo, projMat);
        proj.position.copy(playerMesh.position);
        proj.position.y += 0.2;

        const forward = new THREE.Vector3(
            Math.sin(playerMesh.rotation.y),
            0,
            Math.cos(playerMesh.rotation.y)
        ).normalize();

        projectiles.push({ mesh: proj, dir: forward, speed: 0.40, life: 85, dmg: 2, hitRadius: 1.3 });
        scene.add(proj);
    }
}

// Upchuck Spit Attack (Triggered via SHIFT)
function triggerUpchuckSpit() {
    const count = state.swallowedCount;
    if (count <= 0) return;

    const radius = 2.6 + count * 1.3;
    const forwardOffset = 2.5 + count * 0.7;
    const damage = 2 + count * 2;
    const knockback = 2.0 + count * 0.6;

    const forward = new THREE.Vector3(
        Math.sin(playerMesh.rotation.y),
        0,
        Math.cos(playerMesh.rotation.y)
    ).normalize();

    const center = new THREE.Vector3(
        playerMesh.position.x + forward.x * forwardOffset,
        0.08,
        playerMesh.position.z + forward.z * forwardOffset
    );

    createHazardZone({
        pos: center,
        radius: radius,
        duration: 28,
        tickRate: 30,
        dmg: damage,
        knockback: knockback,
        colorHex: 0x2ecc71,
        withCrystals: false
    });

    state.score += count * 15;
    scoreEl.innerText = "Score: " + state.score;

    state.swallowedCount = 0;
    updateExtraStatus();
}

function damageEnemy(index, dmg, knockback, customSourcePos = null) {
    const enemy = enemies[index];
    if (!enemy) return;
    enemy.hp -= dmg;
    const sourcePos = customSourcePos || (state.possessedObject ? state.possessedObject.mesh.position : playerMesh.position);
    const pushDir = new THREE.Vector3().subVectors(enemy.mesh.position, sourcePos);
    pushDir.y = 0;
    if (pushDir.lengthSq() > 0.001) pushDir.normalize();
    enemy.mesh.position.addScaledVector(pushDir, knockback);

    if (enemy.hp <= 0) {
        scene.remove(enemy.mesh);
        enemies.splice(index, 1);
        state.score += 10;
        scoreEl.innerText = "Score: " + state.score;
    }
}

// Enemy Spawning
const enemyGeo = new THREE.BoxGeometry(1.1, 1.4, 1.1);
let spawnTimer = 0;

function handleEnemySpawning() {
    spawnTimer++;
    if (spawnTimer >= 160 && enemies.length < 8) {
        spawnTimer = 0;
        const mesh = new THREE.Mesh(enemyGeo, new THREE.MeshStandardMaterial({ color: 0x95a5a6 }));
        const angle = Math.random() * Math.PI * 2;
        mesh.position.set(Math.cos(angle) * 23, 0.7, Math.sin(angle) * 23);
        mesh.castShadow = true;
        scene.add(mesh);

        enemies.push({
            mesh: mesh,
            speed: 0.035 + Math.random() * 0.02,
            hp: 3
        });
    }
}

// Main Game Loop
let heatblastConeTick = 0;

function animate() {
    requestAnimationFrame(animate);

    if (state.menuOpen) {
        renderer.render(scene, camera);
        return;
    }

    const activeMesh = state.possessedObject ? state.possessedObject.mesh : playerMesh;

    // Check Hold Primary (E or Left Click held down) with Charge Visual
    if (state.primaryHeld && !state.primaryHoldTriggered) {
        state.primaryHoldFrames++;
        const progress = Math.min(1, state.primaryHoldFrames / HOLD_THRESHOLD);

        // Posiziona ed espande l'anello di caricamento sotto il personaggio attivo
        chargeRing.position.set(activeMesh.position.x, 0.13, activeMesh.position.z);
        chargeRing.scale.set(progress, progress, 1);
        chargeRing.material.opacity = 0.25 + progress * 0.55;

        if (state.primaryHoldFrames >= HOLD_THRESHOLD) {
            state.primaryHoldTriggered = true;
            chargeRing.material.opacity = 0;
            triggerHoldPrimarySpin();
        }
    } else {
        chargeRing.material.opacity = 0;
    }

    // Check Hold Secondary for Heatblast continuous flame cone
    if (state.secondaryHeld && state.activeAlien && state.activeAlien.secondaryType === 'cone_hold') {
        coneMat.color.setHex(0xff5722);
        coneMat.opacity = 0.78;
        state.coneTimer = 6;
        heatblastConeTick++;
        if (heatblastConeTick >= 12) {
            heatblastConeTick = 0;
            fireConeTick(0xff5722, 6.8, 1, 0.9);
        }
    }

    // 1. Horizontal Movement
    let moveX = 0;
    let moveZ = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    const currentSpeed = state.isRolling ? 0.36 : state.speed;

    if (state.swingPhase !== 'swinging') {
        if (moveX !== 0 || moveZ !== 0) {
            const dir = new THREE.Vector3(moveX, 0, moveZ).normalize();
            activeMesh.position.addScaledVector(dir, currentSpeed);
            if (state.spinVisualFrames <= 0) {
                activeMesh.rotation.y = Math.atan2(dir.x, dir.z);
            }
            if (state.isRolling) {
                playerMesh.rotation.x += 0.25;
            }
        } else if (!state.isRolling) {
            playerMesh.rotation.x = 0;
        }
    }

    // Spin Animation when Hold Primary Spin is active
    if (state.spinVisualFrames > 0) {
        state.spinVisualFrames--;
        playerMesh.rotation.y += 0.55;
    }

    // 2. Wildvine & Snare-oh Two-Stage Jump + Fixed-Anchor Swing
    if (state.swingPhase === 'jumping') {
        state.swingTimer--;
        playerMesh.position.y += state.velocityY;
        state.velocityY -= 0.012;

        if (state.swingTimer <= 0) {
            state.swingPhase = 'swinging';
            state.swingTimer = 34;

            const forward = new THREE.Vector3(
                Math.sin(playerMesh.rotation.y),
                0,
                Math.cos(playerMesh.rotation.y)
            ).normalize();

            state.swingDir.copy(forward);
            state.swingAnchor.set(
                playerMesh.position.x + forward.x * 5.5,
                14.5,
                playerMesh.position.z + forward.z * 5.5
            );
            state.swingRadius = playerMesh.position.distanceTo(state.swingAnchor);
            vineLine.visible = true;
        }
    } else if (state.swingPhase === 'swinging') {
        state.swingTimer--;

        playerMesh.position.addScaledVector(state.swingDir, 0.36);
        const offsetFromAnchor = new THREE.Vector3().subVectors(playerMesh.position, state.swingAnchor);
        offsetFromAnchor.normalize().multiplyScalar(state.swingRadius);
        playerMesh.position.copy(state.swingAnchor).add(offsetFromAnchor);

        const posAttr = vineLine.geometry.attributes.position;
        posAttr.setXYZ(0, playerMesh.position.x, playerMesh.position.y + 0.8, playerMesh.position.z);
        posAttr.setXYZ(1, state.swingAnchor.x, state.swingAnchor.y, state.swingAnchor.z);
        posAttr.needsUpdate = true;

        if (state.swingTimer <= 0) {
            state.swingPhase = 'none';
            vineLine.visible = false;
            state.velocityY = 0.14;
            state.isGrounded = false;
        }
    }

    // 3. Standard Vertical Physics (Jump & Flight)
    if (!state.possessedObject && state.swingPhase === 'none') {
        const groundY = state.isRolling ? 1.15 : 0.9 * playerMesh.scale.y;
        const canFly = state.activeAlien && state.activeAlien.canFly;

        if (canFly && keys['Space']) {
            state.isGrounded = false;
            state.velocityY = Math.min(state.velocityY + 0.025, 0.22);
            playerMesh.position.y += state.velocityY;
            playerMesh.position.y = Math.min(playerMesh.position.y, 9.0);
        } else if (!state.isGrounded) {
            playerMesh.position.y += state.velocityY;
            state.velocityY -= canFly ? 0.008 : 0.015;

            if (playerMesh.position.y <= groundY) {
                playerMesh.position.y = groundY;
                state.velocityY = 0;
                state.isGrounded = true;
            }
        } else {
            playerMesh.position.y = groundY;
        }
    } else if (state.possessedObject) {
        activeMesh.position.y = state.possessedObject.size / 2;
        playerMesh.position.copy(activeMesh.position);
    }

    // Arena Bounds
    activeMesh.position.x = THREE.MathUtils.clamp(activeMesh.position.x, -24, 24);
    activeMesh.position.z = THREE.MathUtils.clamp(activeMesh.position.z, -24, 24);

    // Update Ditto Clones Position & Rotation
    if (dittoClones.length > 0) {
        dittoClones.forEach(clone => {
            const rotatedOffset = clone.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), playerMesh.rotation.y);
            const targetPos = playerMesh.position.clone().add(rotatedOffset);
            targetPos.x = THREE.MathUtils.clamp(targetPos.x, -24, 24);
            targetPos.z = THREE.MathUtils.clamp(targetPos.z, -24, 24);
            clone.mesh.position.lerp(targetPos, 0.2);
            clone.mesh.rotation.y = playerMesh.rotation.y;
        });
    }

    // Sync Visual Effects & Camera
    semiRing.position.set(activeMesh.position.x, 0.12, activeMesh.position.z);
    semiRing.rotation.y = activeMesh.rotation.y;

    attackRing.position.set(activeMesh.position.x, 0.1, activeMesh.position.z);

    coneMesh.position.set(activeMesh.position.x, activeMesh.position.y, activeMesh.position.z);
    coneMesh.rotation.y = activeMesh.rotation.y;

    camera.position.set(activeMesh.position.x, activeMesh.position.y + 10, activeMesh.position.z + 13.5);
    camera.lookAt(activeMesh.position.x, activeMesh.position.y, activeMesh.position.z);

    // 4. Omnitrix Timer
    if (state.activeAlien) {
        state.alienTimer--;
        omnitrixEl.style.color = '#e74c3c';
        omnitrixEl.innerText = `OMNITRIX ENERGY: ${Math.ceil(state.alienTimer / 60)}s (Q to revert)`;
        if (state.alienTimer <= 0) revertToBen(false);
    } else if (state.cooldown > 0) {
        state.cooldown--;
        omnitrixEl.style.color = '#f39c12';
        omnitrixEl.innerText = `Omnitrix Recharging: ${Math.ceil(state.cooldown / 60)}s`;
    } else {
        omnitrixEl.style.color = '#2ecc71';
        omnitrixEl.innerText = "OMNITRIX READY (Press Q)";
    }

    // 5. Visual Fades & Temporary Visuals Cleanup
    if (state.semiTimer > 0) {
        state.semiTimer--;
        semiRing.material.opacity = (state.semiTimer / 14) * 0.9;
        if (state.semiTimer <= 0) semiRing.material.opacity = 0;
    }

    if (state.spinRingTimer > 0) {
        state.spinRingTimer--;
        attackRing.material.opacity = (state.spinRingTimer / 18) * 0.9;
        if (state.spinRingTimer <= 0) attackRing.material.opacity = 0;
    }

    if (state.coneTimer > 0) {
        state.coneTimer--;
        coneMat.opacity = (state.coneTimer / 12) * 0.78;
        if (state.coneTimer <= 0) coneMat.opacity = 0;
    }

    for (let i = tempVisuals.length - 1; i >= 0; i--) {
        tempVisuals[i].life--;
        if (tempVisuals[i].life <= 0) {
            scene.remove(tempVisuals[i].mesh);
            tempVisuals.splice(i, 1);
        }
    }

    // 6. Persistent Hazard Zones (Diamondhead 4s Crystal Zone & XLR8 Speed Flurry)
    for (let i = hazardZones.length - 1; i >= 0; i--) {
        const hz = hazardZones[i];
        hz.life--;
        hz.tickTimer--;

        // Pulse opacity near end of lifetime
        hz.mesh.material.opacity = Math.min(0.55, (hz.life / hz.maxLife) * 0.7 + 0.15);

        if (hz.tickTimer <= 0) {
            hz.tickTimer = hz.tickRate;
            for (let j = enemies.length - 1; j >= 0; j--) {
                const enemyPos2D = new THREE.Vector3(enemies[j].mesh.position.x, 0.08, enemies[j].mesh.position.z);
                if (hz.pos.distanceTo(enemyPos2D) <= hz.radius + 0.6) {
                    damageEnemy(j, hz.dmg, hz.knockback, hz.pos);
                }
            }
        }

        if (hz.life <= 0) {
            scene.remove(hz.mesh);
            hazardZones.splice(i, 1);
        }
    }

    // 7. Projectiles (Includes Large Boulders for Four Arms & Stinkfly)
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.mesh.position.addScaledVector(p.dir, p.speed || 0.38);
        if (p.isBoulder) {
            p.mesh.rotation.x += 0.15;
            p.mesh.rotation.z += 0.12;
        }
        p.life--;

        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
            if (p.mesh.position.distanceTo(enemies[j].mesh.position) < (p.hitRadius || 1.3)) {
                damageEnemy(j, p.dmg, p.isBoulder ? 2.6 : 1.2, p.mesh.position);
                hit = true;
                break;
            }
        }

        if (hit || p.life <= 0) {
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
        }
    }

    // 8. Enemies & Collision (with XLR8 Super-Speed Enemy Slowdown)
    if (state.rollHitCooldown > 0) state.rollHitCooldown--;
    handleEnemySpawning();

    const isXLR8 = state.activeAlien && state.activeAlien.id === 'xlr8';
    const enemySpeedMultiplier = isXLR8 ? 0.22 : 1.0;

    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        const toPlayer = new THREE.Vector3().subVectors(activeMesh.position, enemy.mesh.position);
        toPlayer.y = 0;
        const dist = toPlayer.length();
        toPlayer.normalize();

        enemy.mesh.position.addScaledVector(toPlayer, enemy.speed * enemySpeedMultiplier);
        enemy.mesh.lookAt(activeMesh.position.x, enemy.mesh.position.y, activeMesh.position.z);

        const hitDist = state.possessedObject ? (state.possessedObject.size * 0.6 + 0.6) : 1.15;

        if (dist < hitDist) {
            if (state.isRolling) {
                if (state.rollHitCooldown <= 0) {
                    damageEnemy(i, 2, 2.5);
                    state.rollHitCooldown = 10;
                }
                continue;
            }

            if (state.isIntangible) {
                continue;
            }

            if (state.possessedObject) {
                exitPossessedObject();
                damageEnemy(i, 0, 2.5);
                continue;
            }

            const groundY = 0.9 * playerMesh.scale.y;
            if (playerMesh.position.y - groundY < 1.1) {
                alert("Defeated! Final Score: " + state.score);
                for (let k in keys) keys[k] = false;
                state.primaryHeld = false;
                state.secondaryHeld = false;
                enemies.forEach(e => scene.remove(e.mesh));
                enemies = [];
                projectiles.forEach(p => scene.remove(p.mesh));
                projectiles = [];
                hazardZones.forEach(h => scene.remove(h.mesh));
                hazardZones = [];
                state.score = 0;
                scoreEl.innerText = "Score: 0";
                playerMesh.position.set(0, 0.9, 0);
                revertToBen(false);
                state.cooldown = 0;
                break;
            }
        }
    }

    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();