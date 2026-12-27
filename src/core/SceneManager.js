/**
 * FILE: src/core/SceneManager.js
 * SCOPO: Gestisce l'ambiente grafico Three.js: scena, telecamera prospettica, renderer WebGL,
 * illuminazione, pavimento dell'arena, ridimensionamento finestra e raycasting del cursore
 * sul piano orizzontale per permettere al giocatore di mirare col mouse.
 */
import * as THREE from 'three';

export class SceneManager {
    /**
     * Crea la scena 3D, la camera, il renderer, il raycaster per la mira e configura luci ed arena.
     */
    constructor() {
        // Contenitore principale di tutti gli oggetti 3D, luci ed effetti
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x11161d);
        this.scene.fog = new THREE.Fog(0x11161d, 22, 60);

        // Telecamera prospettica con FOV 60° e piano di taglio tra 0.1 e 120 unità
        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);

        // Motore di rendering WebGL con antialiasing e ombre attive
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        document.body.appendChild(this.renderer.domElement);

        // Raycaster e piano infinito orizzontale (y = 0) per convertire il cursore 2D in coordinate 3D
        this.raycaster = new THREE.Raycaster();
        this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        // Vettore riutilizzabile che memorizza l'ultimo punto mirato sul pavimento
        this.aimPoint = new THREE.Vector3();

        this._setupLights();
        this._setupArena();

        window.addEventListener('resize', () => this._onResize());
    }

    /**
     * Configura la luce ambientale diffusa e la luce direzionale principale che proietta le ombre.
     */
    _setupLights() {
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.8));

        // Luce solare direzionale dall'alto-destra per dare profondità e ombre nette
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
        dirLight.position.set(12, 24, 12);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.set(2048, 2048);
        this.scene.add(dirLight);
    }

    /**
     * Costruisce il pavimento dell'arena 50x50 e la griglia di riferimento visiva.
     */
    _setupArena() {
        // Piano orizzontale che riceve le ombre dei personaggi
        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(50, 50),
            new THREE.MeshStandardMaterial({ color: 0x222f3e })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);

        // Griglia verde/grigia utile per percepire velocità e spostamenti
        this.scene.add(new THREE.GridHelper(50, 50, 0x2ecc71, 0x34495e));
    }

    /**
     * Proietta un raggio dalla telecamera attraverso le coordinate del mouse sul piano di altezza targetY
     * e restituisce il punto 3D nel mondo verso cui il giocatore deve guardare.
     * @param {THREE.Vector2} mouseNDC - Coordinate normalizzate del mouse (-1..1).
     * @param {number} targetY - Altezza del piano di intersezione (default 0).
     * @returns {THREE.Vector3|null} Punto 3D mirato oppure null se il raggio è parallelo al piano.
     */
    getMouseWorldPoint(mouseNDC, targetY = 0) {
        this.groundPlane.constant = -targetY;
        this.raycaster.setFromCamera(mouseNDC, this.camera);
        const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.aimPoint);
        return hit ? this.aimPoint : null;
    }

    /**
     * Aggiorna la posizione della telecamera affinché segua il bersaglio dall'alto in terza persona.
     * @param {THREE.Vector3} targetPos - Posizione corrente del giocatore o dell'oggetto posseduto.
     */
    /**
     * Aggiorna dolcemente la telecamera seguendo il giocatore.
     * Quando si usa Way Big, passa a una visuale rialzata dall'alto (top-down angolata)
     * per enfatizzare la scala colossale e l'effetto di schiacciamento dei nemici.
     * @param {THREE.Vector3} targetPos - Posizione del personaggio attivo.
     * @param {string|null} activeAlienId - ID dell'alieno attivo (es. 'way_big').
     */
    updateCamera(targetPos, activeAlienId = null) {
        const isWayBig = activeAlienId === 'way_big';
        const isCannonbolt = activeAlienId === 'cannonbolt';

        // Per Cannonbolt: visuale fissa completamente dall'alto centrata sull'arena (50x50)
        // L'offset Z minimo (0.01) evita il gimbal lock di Three.js su camera.lookAt
        const goalCamPos = isCannonbolt
            ? new THREE.Vector3(0, 45.0, 0.01)
            : new THREE.Vector3(
                targetPos.x,
                targetPos.y + (isWayBig ? 23.5 : 10.0),
                targetPos.z + (isWayBig ? 9.5 : 13.5)
            );

        const goalLookAt = isCannonbolt
            ? new THREE.Vector3(0, 0, 0)
            : new THREE.Vector3(
                targetPos.x,
                targetPos.y + (isWayBig ? 1.5 : 0.0),
                targetPos.z
            );

        if (!this._camPos) {
            this._camPos = goalCamPos.clone();
            this._camLookAt = goalLookAt.clone();
        }

        this._camPos.lerp(goalCamPos, 0.08);
        this._camLookAt.lerp(goalLookAt, 0.08);

        // Estende la nebbia con Cannonbolt per non oscurare l'arena dall'alto (Y = 45)
        const targetFogNear = isCannonbolt ? 48 : 22;
        const targetFogFar = isCannonbolt ? 90 : 60;
        this.scene.fog.near = THREE.MathUtils.lerp(this.scene.fog.near, targetFogNear, 0.08);
        this.scene.fog.far = THREE.MathUtils.lerp(this.scene.fog.far, targetFogFar, 0.08);

        this.camera.position.copy(this._camPos);
        this.camera.lookAt(this._camLookAt);
    }

    /**
     * Disegna un singolo fotogramma della scena dalla prospettiva della telecamera.
     */
    render() {
        this.renderer.render(this.scene, this.camera);
    }

    /**
     * Adatta aspect ratio della telecamera e dimensioni del canvas quando cambia la finestra.
     */
    _onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}