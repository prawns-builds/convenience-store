import * as THREE from 'three';
import { LAYER_NO_REFLECT } from '../render/Pipeline.js';

// Fake volumetric light cones under the street lamps: open cones drawn additively with a soft
// view-angle edge and a 1/distance brightness fall-off from the lamp head. One instanced draw for
// every lamp; main view only (not in the planar reflection).
export function buildLightCones(scene, heads, opts = {}) {
  const H = opts.height ?? 8.35;          // head -> ground
  const R = opts.radius ?? 5.2;           // radius at the ground
  const geo = new THREE.CylinderGeometry(0.16, R, H, 40, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(opts.color ?? 0xffd9b0).multiplyScalar(opts.intensity ?? 0.05) },
      uH: { value: H },
      uLevel: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying float vT;
      uniform float uH;
      void main() {
        vec4 lp = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 wp = modelMatrix * lp;
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * n);
        vT = clamp(0.5 - position.y / uH, 0.0, 1.0); // 0 at the head, 1 at the ground
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uLevel;
      varying vec3 vW; varying vec3 vN; varying float vT;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float ndv = abs(dot(normalize(vN), V));
        // in-scattered light ~ 1/distance from the head; soft at the apex and at the ground
        float vert = max(1.0 / (1.0 + 5.0 * vT) - 0.15, 0.0) * smoothstep(0.0, 0.05, vT) * smoothstep(1.0, 0.8, vT);
        float camD = length(cameraPosition - vW);
        float a = ndv * ndv * vert * smoothstep(2.5, 14.0, camD) * uLevel;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const im = new THREE.InstancedMesh(geo, mat, heads.length);
  const m = new THREE.Matrix4();
  heads.forEach((p, i) => { m.makeTranslation(p.x, p.y - H / 2, p.z); im.setMatrixAt(i, m); });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  im.frustumCulled = false;
  im.castShadow = false; im.receiveShadow = false;
  im.layers.set(LAYER_NO_REFLECT);
  im.renderOrder = 3;
  im.name = 'lightCones';
  scene.add(im);
  return im;
}
