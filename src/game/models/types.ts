import * as THREE from 'three';

export interface PlayerCarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  tailLightMaterial: THREE.MeshStandardMaterial;
  headLightBeamLeft: THREE.Mesh;
  headLightBeamRight: THREE.Mesh;
  headLightEmissiveMat: THREE.MeshStandardMaterial;
  brakeRotorMat: THREE.MeshStandardMaterial;
  exhaustFlameGroup: THREE.Group;
  exhaustFlameMat: THREE.MeshBasicMaterial;
  riderGroup?: THREE.Group;
  throttleGripPivot?: THREE.Group;
  brakeLeverPivot?: THREE.Group;
  clutchLeverPivot?: THREE.Group;
}

export interface TrafficCarRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  bodyPaintMat?: THREE.MeshStandardMaterial;
  wheels: THREE.Group[];
  shadowMeshes?: THREE.Mesh[];
  tailLightMat: THREE.MeshStandardMaterial;
  headLightMat: THREE.MeshStandardMaterial;
  leftBlinkerMat: THREE.MeshStandardMaterial;
  rightBlinkerMat: THREE.MeshStandardMaterial;
  patrolLightLeftMat?: THREE.MeshStandardMaterial;
  patrolLightRightMat?: THREE.MeshStandardMaterial;
  patrolFrontFlashMat?: THREE.MeshStandardMaterial;
}
