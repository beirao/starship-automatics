import * as THREE from 'three';
import type { LightingPreset } from '../sim/types';
import {
  createMegaBayTexture,
  createSmokeSpriteTexture,
  createStarbaseSignTexture,
  createStarfactoryTexture,
} from './textures';

interface VentParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  stackIdx: number;
}

/**
 * Full authentic Starbase Boca Chica complex situated behind Pad A (Z < -58m):
 * - Pad B (Tower 2 — second 146m Mechazilla tower + crawler crane)
 * - Stage 0 Orbital Cryogenic Tank Farm (horizontal LOX/CH4 bullets, vertical silos, spheres,
 *   water deluge tanks, concrete blast walls, elevated cryo pipes, methane flare, & live wind-drifting LOX boil-off plumes)
 * - Highway 4 (Boca Chica Blvd) with streetlights, iconic "STARBASE" monument sign, & Rocket Garden (Starship SN15 + Booster)
 * - Starbase Production Site skyline: Starfactory, Mega Bay 1 & 2 (with lit interior Starship stacks!),
 *   High Bay, Mid Bay, Sprung tents, Starbase Office HQ, Liebherr cranes, & Boca Chica tidal lagoons.
 */
export class StarbaseComplex {
  readonly group = new THREE.Group();

  private faaBeaconMat: THREE.MeshBasicMaterial;
  private flareFlameMat: THREE.MeshBasicMaterial;
  private flareFlameMesh!: THREE.Mesh;
  private megaBayMat!: THREE.MeshStandardMaterial;
  private bayInteriorMat!: THREE.MeshBasicMaterial;
  private starfactoryMat!: THREE.MeshStandardMaterial;
  private officeWindowMat!: THREE.MeshStandardMaterial;
  private signMat!: THREE.MeshStandardMaterial;
  private streetLampMat!: THREE.MeshBasicMaterial;
  private lagoonMat!: THREE.MeshStandardMaterial;

  // Live cryogenic boil-off vapor plumes drifting with mission windX
  private ventStacks: THREE.Vector3[] = [];
  private ventParticles: VentParticle[] = [];
  private ventPositions!: Float32Array;
  private ventSizes!: Float32Array;
  private ventAlphas!: Float32Array;
  private ventGeo!: THREE.BufferGeometry;
  private ventPoints!: THREE.Points;

  constructor() {
    this.faaBeaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.14, 0.1) });
    this.flareFlameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.6, 1.05, 0.2),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const steelDark = new THREE.MeshStandardMaterial({
      color: 0x242b34,
      metalness: 0.72,
      roughness: 0.46,
    });
    const steelMid = new THREE.MeshStandardMaterial({
      color: 0x3b4552,
      metalness: 0.76,
      roughness: 0.38,
    });
    const whiteCryo = new THREE.MeshStandardMaterial({
      color: 0xe6ecf2,
      metalness: 0.22,
      roughness: 0.34,
    });
    const stainlessMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.88,
      roughness: 0.24,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x676c72,
      roughness: 0.92,
      metalness: 0.04,
    });
    const delugeBlueMat = new THREE.MeshStandardMaterial({
      color: 0x294661,
      metalness: 0.52,
      roughness: 0.42,
    });
    const craneRedMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.45,
      roughness: 0.45,
    });
    const craneYellowMat = new THREE.MeshStandardMaterial({
      color: 0xd99b1e,
      metalness: 0.42,
      roughness: 0.42,
    });

    const megaTex = createMegaBayTexture();
    this.megaBayMat = new THREE.MeshStandardMaterial({
      map: megaTex.map,
      emissive: new THREE.Color(0xffdfa8),
      emissiveMap: megaTex.emissiveMap,
      emissiveIntensity: 0.85,
      metalness: 0.55,
      roughness: 0.48,
    });

    this.bayInteriorMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.25, 0.95, 0.62),
    });

    const sfTex = createStarfactoryTexture();
    this.starfactoryMat = new THREE.MeshStandardMaterial({
      map: sfTex.map,
      emissive: new THREE.Color(0xdbeafe),
      emissiveMap: sfTex.emissiveMap,
      emissiveIntensity: 0.75,
      metalness: 0.28,
      roughness: 0.45,
    });

    this.officeWindowMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.45,
      metalness: 0.82,
      roughness: 0.22,
    });

    const signTex = createStarbaseSignTexture();
    this.signMat = new THREE.MeshStandardMaterial({
      map: signTex.map,
      emissive: new THREE.Color(0xe0f2fe),
      emissiveMap: signTex.emissiveMap,
      emissiveIntensity: 0.9,
      roughness: 0.45,
      metalness: 0.35,
    });

    this.streetLampMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.8, 1.35, 0.7),
    });

    this.lagoonMat = new THREE.MeshStandardMaterial({
      color: 0x20475c,
      metalness: 0.78,
      roughness: 0.16,
    });

    // Build each authentic Starbase zone
    this.buildPadB(steelDark, steelMid, concreteMat, craneRedMat);
    this.buildOrbitalTankFarm(steelDark, steelMid, whiteCryo, stainlessMat, concreteMat, delugeBlueMat);
    this.buildHighwayAndRocketGarden(steelDark, steelMid, stainlessMat, concreteMat);
    this.buildProductionSite(steelDark, steelMid, whiteCryo, stainlessMat, concreteMat, craneYellowMat);
    this.buildCoastalFlatsAndScrub();
    this.buildCryoVentPlumes();

    this.setLightingPreset('sunset');
  }

  // ===========================================================================
  // 1. PAD B — SECOND MECHAZILLA CATCH TOWER & CRAWLER CRANE (-142, -158)
  // ===========================================================================
  private buildPadB(
    steelDark: THREE.Material,
    steelMid: THREE.Material,
    concreteMat: THREE.Material,
    craneRedMat: THREE.Material
  ): void {
    const padB = new THREE.Group();
    padB.position.set(-142, 0, -158);

    // Concrete apron & launch flame trench mound
    const apron = new THREE.Mesh(new THREE.BoxGeometry(88, 0.35, 76), concreteMat);
    apron.position.set(8, 0.18, 0);
    apron.receiveShadow = true;
    padB.add(apron);

    const trench = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 24), concreteMat);
    trench.position.set(22, 6, 0);
    padB.add(trench);

    // 146m Truss Tower (same scale as Pad A!)
    const h = 146;
    const w = 4.0;
    const colGeo = new THREE.BoxGeometry(0.9, h, 0.9);
    for (const [cx, cz] of [
      [-w, -w],
      [w, -w],
      [w, w],
      [-w, w],
    ]) {
      const col = new THREE.Mesh(colGeo, steelDark);
      col.position.set(cx, h / 2, cz);
      padB.add(col);
    }

    const core = new THREE.Mesh(new THREE.BoxGeometry(2.4, h - 8, 2.4), steelDark);
    core.position.set(0, h / 2, 0);
    padB.add(core);

    const tiers = 9;
    const tierH = (h - 6) / tiers;
    const beamX = new THREE.BoxGeometry(w * 2, 0.55, 0.55);
    const beamZ = new THREE.BoxGeometry(0.55, 0.55, w * 2);
    const diagLen = Math.hypot(w * 2, tierH);
    const diagAng = Math.atan2(w * 2, tierH);
    const diagGeo = new THREE.BoxGeometry(0.36, diagLen, 0.36);

    for (let i = 0; i <= tiers; i++) {
      const y = 5 + i * tierH;
      for (const s of [-w, w]) {
        const bx = new THREE.Mesh(beamX, steelMid);
        bx.position.set(0, y, s);
        padB.add(bx);
        const bz = new THREE.Mesh(beamZ, steelMid);
        bz.position.set(s, y, 0);
        padB.add(bz);
      }
      if (i < tiers) {
        const cy = y + tierH / 2;
        for (const sz of [-w, w]) {
          const d1 = new THREE.Mesh(diagGeo, steelDark);
          d1.position.set(0, cy, sz);
          d1.rotation.z = diagAng;
          padB.add(d1);
          const d2 = new THREE.Mesh(diagGeo, steelDark);
          d2.position.set(0, cy, sz);
          d2.rotation.z = -diagAng;
          padB.add(d2);
        }
      }
    }

    // Tower 2 Chopsticks Carriage at y = 92m
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(3.5, 11, 11), steelMid);
    carriage.position.set(4.5, 92, 0);
    padB.add(carriage);
    for (const sz of [-5.2, 5.2]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(25, 2.8, 1.4), steelMid);
      arm.position.set(17, 92, sz);
      arm.rotation.y = sz > 0 ? -0.18 : 0.18;
      padB.add(arm);
    }

    // Lightning mast + blinking FAA beacon
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 16, 6), steelMid);
    mast.position.y = h + 8;
    padB.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), this.faaBeaconMat);
    beacon.position.y = h + 16.5;
    padB.add(beacon);

    // Adjacent Liebherr LR 11000 Crawler Crane beside Pad B
    const crane = this.createLatticeCrane(128, craneRedMat, steelDark);
    crane.position.set(-30, 0, 18);
    crane.rotation.y = 0.55;
    padB.add(crane);

    this.group.add(padB);
  }

  // ===========================================================================
  // 2. STAGE 0 ORBITAL CRYOGENIC TANK FARM (MIDGROUND BEHIND PAD A)
  // ===========================================================================
  private buildOrbitalTankFarm(
    steelDark: THREE.Material,
    steelMid: THREE.Material,
    whiteCryo: THREE.Material,
    stainlessMat: THREE.Material,
    concreteMat: THREE.Material,
    delugeBlueMat: THREE.Material
  ): void {
    const farm = new THREE.Group();

    // Concrete pad & blast-deflection perimeter walls
    const padSlab = new THREE.Mesh(new THREE.BoxGeometry(148, 0.4, 86), concreteMat);
    padSlab.position.set(-42, 0.2, -102);
    padSlab.receiveShadow = true;
    farm.add(padSlab);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(118, 5.2, 1.8), concreteMat);
    frontWall.position.set(-44, 2.6, -63);
    farm.add(frontWall);

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.2, 74), concreteMat);
    sideWall.position.set(15, 2.6, -100);
    farm.add(sideWall);

    // Row of 6 gleaming white horizontal LOX / CH4 cryogenic bullet tanks
    const bulletCyl = new THREE.CylinderGeometry(3.2, 3.2, 24, 18);
    const bulletCap = new THREE.SphereGeometry(3.2, 16, 12);
    const saddleGeo = new THREE.BoxGeometry(2.2, 3.2, 5.8);

    for (let i = 0; i < 6; i++) {
      const tx = -82 + i * 16;
      const tz = -84;
      const vessel = new THREE.Group();
      vessel.position.set(tx, 5.0, tz);

      const body = new THREE.Mesh(bulletCyl, whiteCryo);
      body.rotation.x = Math.PI / 2;
      body.castShadow = true;
      vessel.add(body);

      for (const sz of [-12, 12]) {
        const cap = new THREE.Mesh(bulletCap, whiteCryo);
        cap.position.z = sz;
        vessel.add(cap);
      }
      for (const sz of [-7.5, 7.5]) {
        const saddle = new THREE.Mesh(saddleGeo, steelDark);
        saddle.position.set(0, -3.4, sz);
        vessel.add(saddle);
      }
      farm.add(vessel);
    }

    // 6 Vertical Insulated Cryo Silos (GSE style) + Domed Tops
    const siloCyl = new THREE.CylinderGeometry(4.3, 4.3, 27, 18);
    const siloDome = new THREE.SphereGeometry(4.3, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const siloCoords: [number, number][] = [
      [-92, -118],
      [-79, -118],
      [-66, -118],
      [-53, -118],
      [-40, -118],
      [-27, -118],
    ];
    for (const [sx, sz] of siloCoords) {
      const silo = new THREE.Mesh(siloCyl, whiteCryo);
      silo.position.set(sx, 13.5, sz);
      silo.castShadow = true;
      farm.add(silo);
      const dome = new THREE.Mesh(siloDome, whiteCryo);
      dome.position.set(sx, 27, sz);
      farm.add(dome);
    }

    // 2 Large Cryogenic Spheres + 5 Blue Water-Deluge Pressure Vessels
    const sphereGeo = new THREE.SphereGeometry(7.6, 20, 14);
    for (const [sx, sz] of [
      [-10, -115],
      [9, -115],
    ]) {
      const sp = new THREE.Mesh(sphereGeo, whiteCryo);
      sp.position.set(sx, 11.5, sz);
      sp.castShadow = true;
      farm.add(sp);
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 5.2, 5.5, 10), steelDark);
      skirt.position.set(sx, 2.75, sz);
      farm.add(skirt);
    }

    // Row of dark-blue high-pressure water deluge / nitrogen tanks
    const delugeGeo = new THREE.CylinderGeometry(1.75, 1.75, 14, 14);
    for (let i = 0; i < 6; i++) {
      const dx = 22 + i * 5.4;
      const dtank = new THREE.Mesh(delugeGeo, delugeBlueMat);
      dtank.position.set(dx, 7.2, -76);
      farm.add(dtank);
    }

    // Elevated stainless cryogenic pipe rack running from Tank Farm to Pad A & Pad B
    const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 115, 10), stainlessMat);
    mainPipe.rotation.z = Math.PI / 2;
    mainPipe.position.set(-46, 5.8, -68);
    farm.add(mainPipe);

    const feedPipeA = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 58, 10), stainlessMat);
    feedPipeA.rotation.x = Math.PI / 2;
    feedPipeA.position.set(-22, 4.2, -40);
    farm.add(feedPipeA);

    // 3 Active Cryogenic Boil-Off Vent Stacks (emit wind-drifting LOX vapor!)
    const ventCoords: [number, number, number][] = [
      [-86, 26, -68],
      [-48, 22, -124],
      [18, 19, -98],
    ];
    for (const [vx, vh, vz] of ventCoords) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, vh, 8), stainlessMat);
      stack.position.set(vx, vh / 2, vz);
      farm.add(stack);
      this.ventStacks.push(new THREE.Vector3(vx, vh + 0.6, vz));
    }

    // Iconic Starbase Methane Flare Stack with glowing HDR pilot flame
    const flareX = -108;
    const flareZ = -96;
    const flareH = 38;
    const flarePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, flareH, 8), steelMid);
    flarePipe.position.set(flareX, flareH / 2, flareZ);
    farm.add(flarePipe);

    this.flareFlameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 4.6, 10),
      this.flareFlameMat
    );
    this.flareFlameMesh.position.set(flareX, flareH + 2.1, flareZ);
    farm.add(this.flareFlameMesh);

    this.group.add(farm);
  }

  // ===========================================================================
  // 3. HIGHWAY 4 (BOCA CHICA BLVD), "STARBASE" MONUMENT & ROCKET GARDEN
  // ===========================================================================
  private buildHighwayAndRocketGarden(
    steelDark: THREE.Material,
    steelMid: THREE.Material,
    stainlessMat: THREE.Material,
    concreteMat: THREE.Material
  ): void {
    const hwyGroup = new THREE.Group();

    // Wide Asphalt Highway 4 running East-West behind the launch complex
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.92,
      metalness: 0.05,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(1150, 15), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(-220, 0.14, -225);
    road.receiveShadow = true;
    hwyGroup.add(road);

    // Connector road from Highway 4 into Stage 0 launch pad
    const spur = new THREE.Mesh(new THREE.PlaneGeometry(12, 160), roadMat);
    spur.rotation.x = -Math.PI / 2;
    spur.position.set(42, 0.13, -145);
    hwyGroup.add(spur);

    // Dashed yellow Highway 4 centerline (InstancedMesh)
    const dashCount = 46;
    const dashGeo = new THREE.PlaneGeometry(9, 0.35);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dashCount; i++) {
      dummy.position.set(-680 + i * 22, 0.17, -225);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(i, dummy.matrix);
    }
    hwyGroup.add(dashes);

    // Highway 4 Streetlights (Instanced poles + glowing warm lamp bulbs)
    const lampCount = 24;
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 11, 6);
    const bulbGeo = new THREE.SphereGeometry(0.55, 8, 8);
    const poles = new THREE.InstancedMesh(poleGeo, steelMid, lampCount);
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.streetLampMat, lampCount);
    for (let i = 0; i < lampCount; i++) {
      const lx = -540 + i * 32;
      dummy.position.set(lx, 5.5, -216);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 11.1, -216);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    }
    hwyGroup.add(poles, bulbs);

    // Iconic "STARBASE" Architectural Monument Wall along Highway 4
    const signGroup = new THREE.Group();
    signGroup.position.set(-92, 0, -206);
    signGroup.rotation.y = 0.22; // Angled nicely toward Tracking camera!

    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(36, 9.2, 2.2), steelDark);
    wallBack.position.y = 4.6;
    wallBack.castShadow = true;
    signGroup.add(wallBack);

    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(35, 8.6), this.signMat);
    signFace.position.set(0, 4.6, 1.15);
    signGroup.add(signFace);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(40, 1.0, 5.5), concreteMat);
    plinth.position.y = 0.5;
    signGroup.add(plinth);
    hwyGroup.add(signGroup);

    // Starbase Rocket Garden (-195, -275): Iconic displayed Starship prototype (SN15 style) + Booster
    const garden = new THREE.Group();
    garden.position.set(-195, 0, -272);

    const gardenSlab = new THREE.Mesh(new THREE.BoxGeometry(58, 0.4, 34), concreteMat);
    gardenSlab.position.y = 0.2;
    garden.add(gardenSlab);

    // Displayed Starship Ship (50m tall, stainless steel + black TPS tiles + forward/aft flaps!)
    const ship = this.createStaticStarshipMesh(stainlessMat, steelDark);
    ship.position.set(-12, 1.5, 0);
    ship.rotation.y = 0.5;
    garden.add(ship);

    // Displayed Super Heavy test article beside it
    const bStand = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 42, 20), stainlessMat);
    bStand.position.set(14, 22, -2);
    garden.add(bStand);
    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 2.5, 16), concreteMat);
    bBase.position.set(14, 1.25, -2);
    garden.add(bBase);

    hwyGroup.add(garden);
    this.group.add(hwyGroup);
  }

  // ===========================================================================
  // 4. STARBASE PRODUCTION SITE SKYLINE ("BUILD SITE": STARFACTORY, MEGA BAYS 1 & 2, HIGH BAY, HQ)
  // ===========================================================================
  private buildProductionSite(
    steelDark: THREE.Material,
    steelMid: THREE.Material,
    whiteCryo: THREE.Material,
    stainlessMat: THREE.Material,
    concreteMat: THREE.Material,
    craneYellowMat: THREE.Material
  ): void {
    const site = new THREE.Group();

    // Large industrial concrete apron under Production Site
    const prodApron = new THREE.Mesh(new THREE.BoxGeometry(540, 0.45, 250), concreteMat);
    prodApron.position.set(-155, 0.22, -430);
    prodApron.receiveShadow = true;
    site.add(prodApron);

    // --- STARFACTORY (Massive 200m SpaceX white industrial megafactory hall) ---
    const sfGroup = new THREE.Group();
    sfGroup.position.set(-88, 0, -438);
    const sfMain = new THREE.Mesh(new THREE.BoxGeometry(195, 27, 102), this.starfactoryMat);
    sfMain.position.y = 13.5;
    sfMain.castShadow = true;
    sfGroup.add(sfMain);

    // Rooftop industrial HVAC units & skylights
    for (let i = 0; i < 8; i++) {
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(12, 3.6, 9), steelMid);
      hvac.position.set(-76 + i * 22, 28.8, -14 + (i % 2) * 28);
      sfGroup.add(hvac);
    }
    site.add(sfGroup);

    // --- MEGA BAY 1 & MEGA BAY 2 (Twin 116m Towering Steel Skyscrapers!) ---
    const buildMegaBay = (x: number, z: number, height: number, width: number, hasShipInside: boolean) => {
      const bay = new THREE.Group();
      bay.position.set(x, 0, z);

      // Main dark ribbed steel tower
      const shell = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), this.megaBayMat);
      shell.position.y = height / 2;
      shell.castShadow = true;
      bay.add(shell);

      // Rooftop bridge-crane penthouse
      const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 6.5, width * 0.72), steelDark);
      roof.position.y = height + 3.25;
      bay.add(roof);

      // Tall open vertical bay door slot on front (+Z) face showing warmly lit Starship stack inside!
      const doorW = width * 0.36;
      const doorH = height * 0.78;
      const interior = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), this.bayInteriorMat);
      interior.position.set(0, doorH / 2 + 1, width / 2 + 0.25);
      bay.add(interior);

      // Steel sliding bay door frames flanking the opening
      for (const sx of [-doorW / 2 - 1.2, doorW / 2 + 1.2]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, doorH + 2, 1.4), steelMid);
        frame.position.set(sx, doorH / 2 + 1, width / 2 + 0.4);
        bay.add(frame);
      }

      // Stainless Starship/Booster silhouette visible right inside the lit bay opening!
      if (hasShipInside) {
        const stack = new THREE.Mesh(
          new THREE.CylinderGeometry(4.2, 4.2, Math.min(68, doorH - 8), 16),
          stainlessMat
        );
        stack.position.set(0, Math.min(35, doorH * 0.46), width / 2 + 0.6);
        bay.add(stack);
      }

      // Red FAA aviation roof corner beacons
      for (const sx of [-width * 0.44, width * 0.44]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), this.faaBeaconMat);
        b.position.set(sx, height + 7.2, width * 0.35);
        bay.add(b);
      }

      return bay;
    };

    // Mega Bay 1 (116m) & Mega Bay 2 (116m) prominently framing the left-center skyline!
    site.add(buildMegaBay(-232, -418, 116, 40, true));
    site.add(buildMegaBay(-176, -455, 116, 40, true));

    // Classic High Bay (81m) to the west of Mega Bay 1
    site.add(buildMegaBay(-292, -398, 81, 32, false));

    // Mid Bay (64m) & White Sprung Production Tents
    const midBay = new THREE.Mesh(new THREE.BoxGeometry(28, 60, 28), this.megaBayMat);
    midBay.position.set(-342, 30, -425);
    site.add(midBay);

    // White arched Sprung assembly tents
    const tentGeo = new THREE.CylinderGeometry(13, 13, 46, 14, 1, false, 0, Math.PI);
    for (const [tx, tz] of [
      [-318, -342],
      [-358, -342],
      [-268, -340],
    ]) {
      const tent = new THREE.Mesh(tentGeo, whiteCryo);
      tent.rotation.z = Math.PI / 2;
      tent.rotation.y = Math.PI / 2;
      tent.position.set(tx, 1, tz);
      site.add(tent);
    }

    // Modern Starbase Office HQ Building (glass & dark steel) to the east of Starfactory
    const officeGroup = new THREE.Group();
    officeGroup.position.set(42, 0, -392);

    const officeCore = new THREE.Mesh(new THREE.BoxGeometry(58, 28, 34), steelDark);
    officeCore.position.y = 14;
    officeGroup.add(officeCore);

    // Glowing architectural glass facade bands
    for (let floor = 0; floor < 4; floor++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(58.6, 3.6, 34.6), this.officeWindowMat);
      band.position.y = 5 + floor * 6.2;
      officeGroup.add(band);
    }
    site.add(officeGroup);

    // Tall yellow construction crane rising beside Mega Bay 2 / Starfactory
    const buildCrane = this.createLatticeCrane(122, craneYellowMat, steelDark);
    buildCrane.position.set(-132, 0, -412);
    buildCrane.rotation.y = -0.65;
    site.add(buildCrane);

    // Secondary vertical tank cluster & ring yard near Production Site
    const ringGeo = new THREE.CylinderGeometry(4.5, 4.5, 9, 18, 1, true);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(ringGeo, stainlessMat);
      ring.position.set(-55 + i * 13, 4.5, -352);
      site.add(ring);
    }

    this.group.add(site);
  }

  // ===========================================================================
  // 5. BOCA CHICA TIDAL SALT FLATS, LAGOONS & COASTAL SCRUB
  // ===========================================================================
  private buildCoastalFlatsAndScrub(): void {
    // Shallow reflective Boca Chica / Rio Grande tidal lagoon patches behind Highway 4 & east of Starfactory
    const lagoonCoords: [number, number, number, number][] = [
      [95, -295, 175, 110],
      [155, -490, 260, 190],
      [-470, -295, 210, 115],
      [-430, -560, 320, 180],
    ];
    for (const [lx, lz, lw, ld] of lagoonCoords) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld), this.lagoonMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx, 0.08, lz);
      this.group.add(pool);
    }

    // Subtle scattered coastal brush / dune scrub clusters (InstancedMesh, low cost)
    const bushCount = 110;
    const bushGeo = new THREE.DodecahedronGeometry(1.6, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x3f4c36, roughness: 0.95 });
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    const dummy = new THREE.Object3D();
    let seed = 9187;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < bushCount; i++) {
      const bx = -420 + rand() * 580;
      const bz = -155 - rand() * 190;
      // Keep clear of Highway 4 pavement
      const safeZ = Math.abs(bz - -225) < 14 ? bz - 22 : bz;
      const sc = 0.65 + rand() * 1.4;
      dummy.position.set(bx, sc * 0.65, safeZ);
      dummy.scale.set(sc * 1.3, sc * 0.7, sc * 1.2);
      dummy.rotation.y = rand() * Math.PI * 2;
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(bushes);
  }

  // ===========================================================================
  // 6. ACTIVE CRYOGENIC BOIL-OFF VENT PLUMES (DRIFT WITH MISSION WIND!)
  // ===========================================================================
  private buildCryoVentPlumes(): void {
    const count = 96;
    this.ventPositions = new Float32Array(count * 3);
    this.ventSizes = new Float32Array(count);
    this.ventAlphas = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const stackIdx = i % this.ventStacks.length;
      const origin = this.ventStacks[stackIdx];
      const life = 4.2 + (i % 7) * 0.45;
      this.ventParticles.push({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: 0,
        vy: 3.5 + (i % 5) * 0.4,
        vz: 0,
        age: (i / count) * life,
        life,
        stackIdx,
      });
    }

    this.ventGeo = new THREE.BufferGeometry();
    this.ventGeo.setAttribute('position', new THREE.BufferAttribute(this.ventPositions, 3));
    this.ventGeo.setAttribute('aSize', new THREE.BufferAttribute(this.ventSizes, 1));
    this.ventGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.ventAlphas, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: createSmokeSpriteTexture() },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPos.z, 1.0)), 1.0, 140.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a <= 0.005) discard;
          gl_FragColor = vec4(vec3(0.92, 0.96, 1.0) * tex.rgb, a);
        }
      `,
      transparent: true,
      depthWrite: false,
    });

    this.ventPoints = new THREE.Points(this.ventGeo, mat);
    this.ventPoints.frustumCulled = false;
    this.group.add(this.ventPoints);
  }

  private createStaticStarshipMesh(stainless: THREE.Material, blackTps: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 32, 20), stainless);
    cyl.position.y = 16;
    g.add(cyl);

    // Ogive nosecone
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 17, 20), stainless);
    cone.position.y = 40.5;
    g.add(cone);

    // Black ceramic heatshield strip on windward side
    const tps = new THREE.Mesh(
      new THREE.CylinderGeometry(4.56, 4.56, 32, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
      blackTps
    );
    tps.position.y = 16;
    g.add(tps);

    // Aft & Forward aero flaps
    const aftFlapGeo = new THREE.BoxGeometry(3.6, 11.5, 0.45);
    const fwdFlapGeo = new THREE.BoxGeometry(2.5, 7.2, 0.4);
    for (const side of [-1, 1]) {
      const af = new THREE.Mesh(aftFlapGeo, blackTps);
      af.position.set(side * 5.8, 7.5, 0);
      g.add(af);
      const ff = new THREE.Mesh(fwdFlapGeo, blackTps);
      ff.position.set(side * 4.4, 38.5, 0);
      ff.rotation.z = side * 0.25;
      g.add(ff);
    }
    return g;
  }

  private createLatticeCrane(
    boomHeight: number,
    colorMat: THREE.Material,
    darkMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    // Crawler base & counterweight deck
    const base = new THREE.Mesh(new THREE.BoxGeometry(10, 3.8, 12), darkMat);
    base.position.y = 1.9;
    g.add(base);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 9), colorMat);
    cab.position.set(-1.5, 5.8, 0);
    g.add(cab);

    // Tall angled lattice boom
    const boomPivot = new THREE.Group();
    boomPivot.position.set(2.5, 6, 0);
    boomPivot.rotation.z = -0.22;

    const mainChord = new THREE.BoxGeometry(0.45, boomHeight, 0.45);
    for (const [bx, bz] of [
      [-1.1, -1.1],
      [1.1, -1.1],
      [1.1, 1.1],
      [-1.1, 1.1],
    ]) {
      const c = new THREE.Mesh(mainChord, colorMat);
      c.position.set(bx, boomHeight / 2, bz);
      boomPivot.add(c);
    }
    const cross = new THREE.BoxGeometry(2.4, 0.35, 2.4);
    for (let y = 8; y < boomHeight; y += 10) {
      const r = new THREE.Mesh(cross, colorMat);
      r.position.y = y;
      boomPivot.add(r);
    }
    g.add(boomPivot);
    return g;
  }

  setLightingPreset(preset: LightingPreset): void {
    if (preset === 'day') {
      this.megaBayMat.emissiveIntensity = 0.22;
      this.bayInteriorMat.color.setRGB(0.65, 0.56, 0.45);
      this.starfactoryMat.emissiveIntensity = 0.15;
      this.officeWindowMat.emissiveIntensity = 0.12;
      this.signMat.emissiveIntensity = 0.15;
      this.streetLampMat.color.setRGB(0.65, 0.65, 0.65);
      this.lagoonMat.color.setHex(0x1f5f78);
    } else if (preset === 'sunset') {
      this.megaBayMat.emissiveIntensity = 0.95;
      this.bayInteriorMat.color.setRGB(1.35, 0.98, 0.62);
      this.starfactoryMat.emissiveIntensity = 0.78;
      this.officeWindowMat.emissiveIntensity = 0.55;
      this.signMat.emissiveIntensity = 0.9;
      this.streetLampMat.color.setRGB(1.9, 1.35, 0.68);
      this.lagoonMat.color.setHex(0x28475c);
    } else {
      // Dramatic Starbase Night Skyline!
      this.megaBayMat.emissiveIntensity = 1.65;
      this.bayInteriorMat.color.setRGB(1.75, 1.28, 0.78);
      this.starfactoryMat.emissiveIntensity = 1.45;
      this.officeWindowMat.emissiveIntensity = 1.25;
      this.signMat.emissiveIntensity = 1.65;
      this.streetLampMat.color.setRGB(2.4, 1.75, 0.85);
      this.lagoonMat.color.setHex(0x0a1929);
    }
  }

  update(time: number, dt: number, windX: number): void {
    // Blinking red FAA aviation warning lights on Pad B, Mega Bay 1 & 2, High Bay
    const blink = Math.sin(time * 3.1 + 1.1) > 0.2 ? 1.0 : 0.12;
    this.faaBeaconMat.color.setRGB(2.5 * blink, 0.14 * blink, 0.08 * blink);

    // Subtle methane flare stack flicker
    const fl = 0.8 + 0.25 * Math.sin(time * 19) + 0.15 * Math.cos(time * 31);
    this.flareFlameMesh.scale.set(0.85 + 0.2 * fl, 0.75 + 0.45 * fl, 0.85 + 0.2 * fl);
    this.flareFlameMesh.rotation.z = Math.max(-0.45, Math.min(0.45, -windX * 0.025));

    // Update cryogenic boil-off vapor plumes drifting with live mission wind!
    const effWind = Math.abs(windX) > 0.3 ? windX : -2.2; // Gentle sea breeze if calm
    const stepDt = Math.min(0.05, Math.max(0.001, dt));
    for (let i = 0; i < this.ventParticles.length; i++) {
      const p = this.ventParticles[i];
      p.age += stepDt;
      if (p.age >= p.life) {
        const origin = this.ventStacks[p.stackIdx];
        p.age = 0;
        p.x = origin.x + (Math.random() - 0.5) * 0.8;
        p.y = origin.y;
        p.z = origin.z + (Math.random() - 0.5) * 0.8;
        p.vx = effWind * 0.45 + (Math.random() - 0.5) * 1.2;
        p.vy = 3.2 + Math.random() * 1.8;
        p.vz = (Math.random() - 0.5) * 1.2;
      } else {
        p.vx += (effWind * 0.85 - p.vx) * Math.min(1, stepDt * 1.2);
        p.x += p.vx * stepDt;
        p.y += p.vy * stepDt;
        p.z += p.vz * stepDt;
      }

      const u = p.age / p.life;
      this.ventPositions[i * 3] = p.x;
      this.ventPositions[i * 3 + 1] = p.y;
      this.ventPositions[i * 3 + 2] = p.z;
      this.ventSizes[i] = 3.5 + u * 22.0;
      this.ventAlphas[i] = Math.min(1, u / 0.15) * Math.pow(1 - u, 1.3) * 0.36;
    }

    this.ventGeo.attributes.position.needsUpdate = true;
    this.ventGeo.attributes.aSize.needsUpdate = true;
    this.ventGeo.attributes.aAlpha.needsUpdate = true;
  }

  dispose(): void {
    this.ventGeo.dispose();
  }
}
