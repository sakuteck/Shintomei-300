import * as THREE from 'three';
import { roadElevationY } from './routeGeometry';

export class CollisionVfxSystem {
  private readonly sparkCount = 220;
  private sparkLines: THREE.LineSegments;
  private sparkMat: THREE.LineBasicMaterial;
  private sparkPositions: Float32Array;
  private sparkColors: Float32Array;
  private sparkVelX: Float32Array;
  private sparkVelY: Float32Array;
  private sparkVelZ: Float32Array;
  private sparkHeadX: Float32Array;
  private sparkHeadY: Float32Array;
  private sparkHeadZ: Float32Array;
  private sparkLife: Float32Array;
  private sparkMaxLife: Float32Array;
  private sparkCursor = 0;
  private activeSparkCount = 0;

  private readonly debrisCount = 80;
  private debrisPoints: THREE.Points;
  private debrisMat: THREE.PointsMaterial;
  private debrisPositions: Float32Array;
  private debrisColors: Float32Array;
  private debrisVelX: Float32Array;
  private debrisVelY: Float32Array;
  private debrisVelZ: Float32Array;
  private debrisLife: Float32Array;
  private debrisCursor = 0;
  private activeDebrisCount = 0;

  private readonly smokeCount = 72;
  private smokePoints: THREE.Points;
  private smokeMat: THREE.PointsMaterial;
  private smokePositions: Float32Array;
  private smokeVelX: Float32Array;
  private smokeVelY: Float32Array;
  private smokeVelZ: Float32Array;
  private smokeLife: Float32Array;
  private smokeMaxLife: Float32Array;
  private smokeCursor = 0;
  private activeSmokeCount = 0;

  private impactLight: THREE.PointLight | null = null;
  private impactLightEnergy = 0;
  private isSoftwareGl: boolean;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;

    this.sparkPositions = new Float32Array(this.sparkCount * 6);
    this.sparkColors = new Float32Array(this.sparkCount * 6);
    this.sparkVelX = new Float32Array(this.sparkCount);
    this.sparkVelY = new Float32Array(this.sparkCount);
    this.sparkVelZ = new Float32Array(this.sparkCount);
    this.sparkHeadX = new Float32Array(this.sparkCount);
    this.sparkHeadY = new Float32Array(this.sparkCount);
    this.sparkHeadZ = new Float32Array(this.sparkCount);
    this.sparkLife = new Float32Array(this.sparkCount);
    this.sparkMaxLife = new Float32Array(this.sparkCount);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));
    this.sparkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkLines = new THREE.LineSegments(sparkGeo, this.sparkMat);
    this.sparkLines.frustumCulled = false;
    this.sparkLines.visible = false;
    scene.add(this.sparkLines);

    this.debrisPositions = new Float32Array(this.debrisCount * 3);
    this.debrisColors = new Float32Array(this.debrisCount * 3);
    this.debrisVelX = new Float32Array(this.debrisCount);
    this.debrisVelY = new Float32Array(this.debrisCount);
    this.debrisVelZ = new Float32Array(this.debrisCount);
    this.debrisLife = new Float32Array(this.debrisCount);
    const debrisGeo = new THREE.BufferGeometry();
    debrisGeo.setAttribute('position', new THREE.BufferAttribute(this.debrisPositions, 3));
    debrisGeo.setAttribute('color', new THREE.BufferAttribute(this.debrisColors, 3));
    this.debrisMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.debrisPoints = new THREE.Points(debrisGeo, this.debrisMat);
    this.debrisPoints.frustumCulled = false;
    this.debrisPoints.visible = false;
    scene.add(this.debrisPoints);

    this.smokePositions = new Float32Array(this.smokeCount * 3);
    this.smokeVelX = new Float32Array(this.smokeCount);
    this.smokeVelY = new Float32Array(this.smokeCount);
    this.smokeVelZ = new Float32Array(this.smokeCount);
    this.smokeLife = new Float32Array(this.smokeCount);
    this.smokeMaxLife = new Float32Array(this.smokeCount);
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    this.smokeMat = new THREE.PointsMaterial({
      color: 0xdce4ee,
      size: 1.05,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.visible = false;
    scene.add(this.smokePoints);

    if (!isSoftwareGl) {
      this.impactLight = new THREE.PointLight(0xff9436, 0, 20, 1.8);
      scene.add(this.impactLight);
    }
  }

  public emitBurst(
    x: number,
    y: number,
    z: number,
    normalX: number,
    normalZ: number,
    vehicleSpeedMs: number,
    severity: number,
    kind: 'vehicle' | 'guardrail' | 'curb',
    isScraping: boolean,
    particlesEnabled: boolean,
    dynamicLightsEnabled: boolean,
  ): void {
    if (this.isSoftwareGl) return;
    const sev = Math.max(0.1, Math.min(1, severity));

    if (dynamicLightsEnabled && this.impactLight) {
      this.impactLight.position.set(x, y + 0.55, z);
      this.impactLightEnergy = Math.max(this.impactLightEnergy, isScraping ? 12 : 24 + sev * 48);
    }

    if (!particlesEnabled && isScraping) return;

    const baseFwdVelZ = -vehicleSpeedMs * 0.58;
    const sparksToEmit =
      kind === 'curb'
        ? isScraping
          ? 2
          : 8
        : isScraping
          ? 6
          : Math.round(18 + sev * 38);

    for (let i = 0; i < sparksToEmit; i++) {
      const idx = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;
      this.sparkHeadX[idx] = x + (Math.random() - 0.5) * 0.35;
      this.sparkHeadY[idx] = y + 0.2 + Math.random() * 0.55;
      this.sparkHeadZ[idx] = z + (Math.random() - 0.5) * 0.45;

      const spread = isScraping ? 4.5 : 8.5 + sev * 9.0;
      this.sparkVelX[idx] = normalX * (2.5 + Math.random() * spread) + (Math.random() - 0.5) * spread;
      this.sparkVelY[idx] = 2.2 + Math.random() * (isScraping ? 4.2 : 6.8 + sev * 5.0);
      this.sparkVelZ[idx] =
        baseFwdVelZ * (0.45 + Math.random() * 0.45) +
        normalZ * (2.0 + Math.random() * 5.0) +
        (Math.random() - 0.5) * 6.0;

      const maxLife = isScraping ? 0.24 + Math.random() * 0.22 : 0.34 + Math.random() * 0.38;
      this.sparkLife[idx] = maxLife;
      this.sparkMaxLife[idx] = maxLife;
      this.activeSparkCount = this.sparkCount;
    }

    if (!isScraping && sev > 0.22) {
      const debrisToEmit = Math.round(6 + sev * 18);
      for (let i = 0; i < debrisToEmit; i++) {
        const idx = this.debrisCursor;
        this.debrisCursor = (this.debrisCursor + 1) % this.debrisCount;
        this.debrisPositions[idx * 3] = x + (Math.random() - 0.5) * 0.55;
        this.debrisPositions[idx * 3 + 1] = y + 0.35 + Math.random() * 0.5;
        this.debrisPositions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.55;

        const spread = 6.5 + sev * 8.5;
        this.debrisVelX[idx] = normalX * (2 + Math.random() * 6) + (Math.random() - 0.5) * spread;
        this.debrisVelY[idx] = 3.5 + Math.random() * (6.5 + sev * 4.5);
        this.debrisVelZ[idx] = baseFwdVelZ * 0.4 + (Math.random() - 0.5) * 8.0;
        this.debrisLife[idx] = 0.75 + Math.random() * 0.65;

        const rType = Math.random();
        if (kind === 'vehicle' && rType > 0.78) {
          this.debrisColors[idx * 3] = 1.0;
          this.debrisColors[idx * 3 + 1] = 0.22;
          this.debrisColors[idx * 3 + 2] = 0.14;
        } else if (rType > 0.45) {
          this.debrisColors[idx * 3] = 0.72;
          this.debrisColors[idx * 3 + 1] = 0.76;
          this.debrisColors[idx * 3 + 2] = 0.82;
        } else {
          this.debrisColors[idx * 3] = 0.14;
          this.debrisColors[idx * 3 + 1] = 0.16;
          this.debrisColors[idx * 3 + 2] = 0.18;
        }
        this.activeDebrisCount = this.debrisCount;
      }

      const smokeToEmit = Math.round(5 + sev * 14);
      for (let i = 0; i < smokeToEmit; i++) {
        const idx = this.smokeCursor;
        this.smokeCursor = (this.smokeCursor + 1) % this.smokeCount;
        this.smokePositions[idx * 3] = x + (Math.random() - 0.5) * 0.9;
        this.smokePositions[idx * 3 + 1] = y + 0.35 + Math.random() * 0.55;
        this.smokePositions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.9;
        this.smokeVelX[idx] = normalX * (1 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.4;
        this.smokeVelY[idx] = 1.2 + Math.random() * 2.2;
        this.smokeVelZ[idx] = baseFwdVelZ * 0.2 + (Math.random() - 0.5) * 2.5;
        const maxL = 0.65 + Math.random() * 0.55;
        this.smokeLife[idx] = maxL;
        this.smokeMaxLife[idx] = maxL;
        this.activeSmokeCount = this.smokeCount;
      }
    }
  }

  public step(dt: number, useDynamicLights: boolean): void {
    if (this.impactLight) {
      if (this.impactLightEnergy > 0.05 && dt > 0) {
        this.impactLightEnergy = Math.max(0, this.impactLightEnergy - dt * 155);
      }
      this.impactLight.intensity = useDynamicLights ? this.impactLightEnergy : 0;
    }

    if (this.activeSparkCount > 0 && dt > 0) {
      let aliveSparks = 0;
      const sPosAttr = this.sparkLines.geometry.attributes.position as THREE.BufferAttribute;
      const sColAttr = this.sparkLines.geometry.attributes.color as THREE.BufferAttribute;
      const tailLag = 0.028;

      for (let i = 0; i < this.sparkCount; i++) {
        const life = this.sparkLife[i];
        if (life <= 0) {
          const base = i * 6;
          this.sparkPositions[base] = 0;
          this.sparkPositions[base + 1] = -500;
          this.sparkPositions[base + 2] = 0;
          this.sparkPositions[base + 3] = 0;
          this.sparkPositions[base + 4] = -500;
          this.sparkPositions[base + 5] = 0;
          continue;
        }
        const nextLife = life - dt;
        this.sparkLife[i] = nextLife;
        if (nextLife <= 0) continue;
        aliveSparks++;

        this.sparkVelY[i] -= 19.5 * dt;
        this.sparkVelX[i] *= 1 - 1.2 * dt;
        this.sparkVelZ[i] *= 1 - 0.85 * dt;

        this.sparkHeadX[i] += this.sparkVelX[i] * dt;
        this.sparkHeadY[i] += this.sparkVelY[i] * dt;
        this.sparkHeadZ[i] += this.sparkVelZ[i] * dt;

        const floorY = roadElevationY(-this.sparkHeadZ[i]) + 0.04;
        if (this.sparkHeadY[i] < floorY && this.sparkVelY[i] < 0) {
          this.sparkHeadY[i] = floorY;
          this.sparkVelY[i] = -this.sparkVelY[i] * 0.42;
          this.sparkVelX[i] *= 0.82;
          this.sparkVelZ[i] *= 0.85;
        }

        const norm = nextLife / Math.max(0.01, this.sparkMaxLife[i]);
        const hx = this.sparkHeadX[i];
        const hy = this.sparkHeadY[i];
        const hz = this.sparkHeadZ[i];
        const base = i * 6;
        this.sparkPositions[base] = hx;
        this.sparkPositions[base + 1] = hy;
        this.sparkPositions[base + 2] = hz;
        this.sparkPositions[base + 3] = hx - this.sparkVelX[i] * tailLag;
        this.sparkPositions[base + 4] = hy - this.sparkVelY[i] * tailLag;
        this.sparkPositions[base + 5] = hz - this.sparkVelZ[i] * tailLag;

        const bright = Math.min(1, norm * 1.4);
        this.sparkColors[base] = 1.0 * bright;
        this.sparkColors[base + 1] = 0.88 * bright;
        this.sparkColors[base + 2] = 0.55 * bright;
        this.sparkColors[base + 3] = 1.0 * norm;
        this.sparkColors[base + 4] = 0.36 * norm;
        this.sparkColors[base + 5] = 0.04 * norm;
      }

      if (aliveSparks === 0) {
        this.activeSparkCount = 0;
        this.sparkLines.visible = false;
      } else {
        this.sparkLines.visible = true;
        sPosAttr.needsUpdate = true;
        sColAttr.needsUpdate = true;
      }
    }

    if (this.activeDebrisCount > 0 && dt > 0) {
      let aliveDebris = 0;
      const dPosAttr = this.debrisPoints.geometry.attributes.position as THREE.BufferAttribute;
      const dColAttr = this.debrisPoints.geometry.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < this.debrisCount; i++) {
        if (this.debrisLife[i] <= 0) {
          this.debrisPositions[i * 3 + 1] = -500;
          continue;
        }
        this.debrisLife[i] -= dt;
        if (this.debrisLife[i] <= 0) {
          this.debrisPositions[i * 3 + 1] = -500;
          continue;
        }
        aliveDebris++;
        this.debrisVelY[i] -= 18.0 * dt;
        this.debrisPositions[i * 3] += this.debrisVelX[i] * dt;
        this.debrisPositions[i * 3 + 1] += this.debrisVelY[i] * dt;
        this.debrisPositions[i * 3 + 2] += this.debrisVelZ[i] * dt;

        const floorY = roadElevationY(-this.debrisPositions[i * 3 + 2]) + 0.05;
        if (this.debrisPositions[i * 3 + 1] < floorY && this.debrisVelY[i] < 0) {
          this.debrisPositions[i * 3 + 1] = floorY;
          this.debrisVelY[i] = -this.debrisVelY[i] * 0.36;
          this.debrisVelX[i] *= 0.72;
          this.debrisVelZ[i] *= 0.75;
        }
      }
      if (aliveDebris === 0) {
        this.activeDebrisCount = 0;
        this.debrisPoints.visible = false;
      } else {
        this.debrisPoints.visible = true;
        dPosAttr.needsUpdate = true;
        dColAttr.needsUpdate = true;
      }
    }

    if (this.activeSmokeCount > 0 && dt > 0) {
      let aliveSmoke = 0;
      const mPosAttr = this.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.smokeCount; i++) {
        if (this.smokeLife[i] <= 0) {
          this.smokePositions[i * 3 + 1] = -500;
          continue;
        }
        this.smokeLife[i] -= dt;
        if (this.smokeLife[i] <= 0) {
          this.smokePositions[i * 3 + 1] = -500;
          continue;
        }
        aliveSmoke++;
        this.smokeVelX[i] *= 1 - 1.6 * dt;
        this.smokeVelZ[i] *= 1 - 1.6 * dt;
        this.smokePositions[i * 3] += this.smokeVelX[i] * dt;
        this.smokePositions[i * 3 + 1] += this.smokeVelY[i] * dt;
        this.smokePositions[i * 3 + 2] += this.smokeVelZ[i] * dt;
      }
      if (aliveSmoke === 0) {
        this.activeSmokeCount = 0;
        this.smokePoints.visible = false;
      } else {
        this.smokePoints.visible = true;
        mPosAttr.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.sparkMat.dispose();
    this.sparkLines.geometry.dispose();
    this.debrisMat.dispose();
    this.debrisPoints.geometry.dispose();
    this.smokeMat.dispose();
    this.smokePoints.geometry.dispose();
  }
}
