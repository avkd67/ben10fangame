/**
 * FILE: src/factories/ModelFactory.js
 * SCOPO: Carica i modelli .glb per Ben, alieni, nemici e boss con fallback su blocco colorato.
 * Ripulisce duplicati e prop staccati giganti, corregge la scala e l'inversione dei vertici
 * di way_big.glb e normalizza scala, rotazione frontale e punto d'appoggio (0, 0, 0).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const MODEL_YAW_CORRECTIONS = {
    heatblast: -Math.PI / 2,
    wildmutt: -Math.PI / 2,
    upgrade: -Math.PI / 2,
    stinkfly: -Math.PI / 2,
    ghostfreak: -Math.PI / 2,
    way_big: -Math.PI / 2
};

export class ModelFactory {
    constructor() {
        this.loader = new GLTFLoader();
        this.loadedCache = new Map();
        this.missingCache = new Set();
    }

    createCharacterGroup(config) {
        const group = new THREE.Group();
        const [sx, sy, sz] = config.scale || [1, 1.8, 1];

        const placeholderGeo = new THREE.BoxGeometry(sx, sy, sz);
        const placeholderMat = new THREE.MeshStandardMaterial({
            color: config.color || 0x2ecc71,
            roughness: 0.55
        });
        const placeholderMesh = new THREE.Mesh(placeholderGeo, placeholderMat);
        placeholderMesh.position.y = sy / 2;
        placeholderMesh.castShadow = true;
        placeholderMesh.receiveShadow = true;

        group.add(placeholderMesh);
        group.userData.visual = placeholderMesh;
        group.userData.isFallback = true;

        const modelPath = config.modelPath;
        if (!modelPath || this.missingCache.has(modelPath)) {
            return group;
        }

        if (this.loadedCache.has(modelPath)) {
            this._applyModelToGroup(group, this.loadedCache.get(modelPath), config);
            return group;
        }

        this._loadAndAttach(group, modelPath, config);
        return group;
    }

    async _loadAndAttach(group, modelPath, config) {
        try {
            const response = await fetch(modelPath, { method: 'HEAD' });
            if (!response.ok) {
                this.missingCache.add(modelPath);
                return;
            }
        } catch {
            this.missingCache.add(modelPath);
            return;
        }

        this.loader.load(
            modelPath,
            (gltf) => {
                const rawScene = gltf.scene;
                this.loadedCache.set(modelPath, rawScene);
                this._applyModelToGroup(group, rawScene, config);
            },
            undefined,
            () => {
                this.missingCache.add(modelPath);
            }
        );
    }

    /**
     * Corregge l'esportazione corrotta di way_big.glb:
     * - Le mesh del corpo (Bip001 Pelvis_Waybig-*) hanno vertici invertiti e scalati di 500.000x
     *   rispetto alle inverseBindMatrices dello scheletro: li riportiamo a (-v / 500000).
     * - Riporta le ossa delle mani alla distanza anatomica dell'avambraccio (~305 unità).
     * - Nasconde le mesh staccate di denti/lingua (Thongue/Teeths) fuori scala.
     */
    _fixWayBigRig(rootObj) {
        rootObj.traverse((node) => {
            const name = (node.name || '').toLowerCase();

            // Nasconde denti/lingua esportati a 130.000 unità con scala 5000
            if (
                name.includes('thongue') ||
                name.includes('teeths') ||
                name === 'object_64' ||
                name === 'object_65' ||
                name === 'object_66' ||
                name === 'object_67' ||
                name === 'object_68' ||
                name === 'object_69'
            ) {
                node.visible = false;
            }

            // Riporta le mani alla lunghezza dell'avambraccio
            if (name.includes('lefthand_010') || name.includes('righthand_030')) {
                if (node.position.y > 400) {
                    node.position.y = 305;
                }
            }

            // Corregge i vertici delle mesh del corpo (esportati negati e moltiplicati per 500.000)
            if (node.isSkinnedMesh && node.visible && node.geometry) {
                const posAttr = node.geometry.attributes && node.geometry.attributes.position;
                if (posAttr && posAttr.count > 0) {
                    node.geometry = node.geometry.clone();
                    const newPos = node.geometry.attributes.position;
                    let maxCoord = 0;
                    for (let i = 0; i < newPos.count; i++) {
                        maxCoord = Math.max(
                            maxCoord,
                            Math.abs(newPos.getX(i)),
                            Math.abs(newPos.getY(i)),
                            Math.abs(newPos.getZ(i))
                        );
                    }
                    if (maxCoord > 10000) {
                        const invScale = -1 / 500000;
                        for (let i = 0; i < newPos.count; i++) {
                            newPos.setXYZ(
                                i,
                                newPos.getX(i) * invScale,
                                newPos.getY(i) * invScale,
                                newPos.getZ(i) * invScale
                            );
                        }
                        newPos.needsUpdate = true;
                        node.geometry.computeBoundingBox();
                        node.geometry.computeBoundingSphere();
                    }
                }
            }
        });

        rootObj.updateMatrixWorld(true);
        rootObj.traverse((child) => {
            if (child.isSkinnedMesh && child.skeleton) {
                child.skeleton.calculateInverses();
                child.skeleton.update();
            }
        });
    }

    _sanitizeModelScene(rootObj, modelId) {
        const toHide = [];

        rootObj.traverse((node) => {
            const name = (node.name || '').toLowerCase();

            if (modelId === 'ben_10' || name.includes('ben_young')) {
                if (name.includes('armature_70') || name.includes('00000000.002')) {
                    toHide.push(node);
                }
            }

            if (node.isLight || node.isCamera) {
                toHide.push(node);
            }
        });

        for (const node of toHide) {
            node.visible = false;
            if (node.parent) {
                node.parent.remove(node);
            }
        }

        if (modelId === 'way_big') {
            this._fixWayBigRig(rootObj);
        }

        rootObj.updateMatrixWorld(true);
        const skinnedMeshes = [];
        const staticMeshes = [];

        rootObj.traverse((child) => {
            if (!child.isMesh || !child.visible) return;
            if (child.isSkinnedMesh) {
                if (child.skeleton) child.skeleton.update();
                skinnedMeshes.push(child);
            } else {
                staticMeshes.push(child);
            }
        });

        if (skinnedMeshes.length > 0 && staticMeshes.length > 0) {
            const skinnedBox = this._computeBoxFromMeshList(skinnedMeshes);
            const skinnedSize = new THREE.Vector3();
            skinnedBox.getSize(skinnedSize);
            const maxCoreDim = Math.max(skinnedSize.x, skinnedSize.y, skinnedSize.z);

            if (maxCoreDim > 0.0001) {
                for (const mesh of staticMeshes) {
                    const propBox = this._computeBoxFromMeshList([mesh]);
                    const propSize = new THREE.Vector3();
                    propBox.getSize(propSize);
                    const maxPropDim = Math.max(propSize.x, propSize.y, propSize.z);

                    if (maxPropDim > maxCoreDim * 2.2) {
                        mesh.visible = false;
                    }
                }
            }
        }
    }

    _computeBoxFromMeshList(meshes) {
        const totalBox = new THREE.Box3();
        const localBox = new THREE.Box3();
        let hasValid = false;

        for (const child of meshes) {
            if (!child.visible || !child.geometry) continue;
            const posAttr = child.geometry.attributes && child.geometry.attributes.position;
            if (!posAttr || posAttr.count === 0) continue;

            if (child.isSkinnedMesh) {
                if (child.skeleton) child.skeleton.update();
                child.computeBoundingBox();
                if (!child.boundingBox) continue;
                localBox.copy(child.boundingBox);
            } else {
                child.geometry.computeBoundingBox();
                if (!child.geometry.boundingBox) continue;
                localBox.copy(child.geometry.boundingBox);
            }

            localBox.applyMatrix4(child.matrixWorld);
            if (!isNaN(localBox.min.x) && !isNaN(localBox.max.x) && isFinite(localBox.min.x)) {
                totalBox.union(localBox);
                hasValid = true;
            }
        }

        return hasValid ? totalBox : new THREE.Box3();
    }

    _computeCleanMeshBox(rootObj) {
        rootObj.updateMatrixWorld(true);
        const visibleMeshes = [];
        rootObj.traverse((child) => {
            if (child.isMesh && child.visible) {
                visibleMeshes.push(child);
            }
        });

        const box = this._computeBoxFromMeshList(visibleMeshes);
        return box.isEmpty() ? new THREE.Box3().setFromObject(rootObj) : box;
    }

    _applyModelToGroup(group, sourceScene, config = {}) {
        const targetScale = config.scale || [1, 1.8, 1];
        const [targetW, targetH, targetD] = targetScale;
        const modelId = (config.id || '').toLowerCase();

        const modelClone = SkeletonUtils.clone(sourceScene);
        modelClone.position.set(0, 0, 0);
        modelClone.rotation.set(0, 0, 0);

        this._sanitizeModelScene(modelClone, modelId);

        modelClone.traverse((child) => {
            if (child.isMesh && child.visible) {
                child.castShadow = true;
                child.receiveShadow = true;
                child.frustumCulled = false;
                if (child.material) {
                    child.material = Array.isArray(child.material)
                        ? child.material.map((m) => m.clone())
                        : child.material.clone();
                }
            }
        });

        const pivotWrapper = new THREE.Group();

        const yawCorrection = MODEL_YAW_CORRECTIONS[modelId] || 0;
        if (yawCorrection !== 0) {
            modelClone.rotation.y = yawCorrection;
        }

        pivotWrapper.add(modelClone);

        const rawBox = this._computeCleanMeshBox(pivotWrapper);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);

        if (rawSize.y > 0.0001) {
            let scaleFactor = targetH / rawSize.y;

            const maxHoriz = Math.max(targetW, targetD) * 2.2;
            if (rawSize.x * scaleFactor > maxHoriz) {
                scaleFactor = maxHoriz / rawSize.x;
            }
            if (rawSize.z * scaleFactor > maxHoriz) {
                scaleFactor = maxHoriz / rawSize.z;
            }

            modelClone.scale.multiplyScalar(scaleFactor);

            const scaledBox = this._computeCleanMeshBox(pivotWrapper);
            const scaledCenter = new THREE.Vector3();
            scaledBox.getCenter(scaledCenter);

            modelClone.position.x -= scaledCenter.x;
            modelClone.position.z -= scaledCenter.z;
            modelClone.position.y -= scaledBox.min.y;
        }

        if (group.userData.visual && group.userData.isFallback) {
            group.remove(group.userData.visual);
            group.userData.visual.geometry.dispose();
            group.userData.visual.material.dispose();
        }

        group.add(pivotWrapper);
        group.userData.visual = pivotWrapper;
        group.userData.isFallback = false;

        if (typeof group.userData.onModelLoaded === 'function') {
            group.userData.onModelLoaded(pivotWrapper);
        }
    }
}