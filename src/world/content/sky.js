import * as THREE from 'three';
import { G } from '../../gfx/Materials.js';

// Storm sky dome: two scrolling cloud layers, horizon glow, lightning illumination.
export function buildSky(ctx) {
  const uniforms = {
    tClouds: { value: ctx.tex.clouds },
    uTime: G.uTime,
    uLightning: G.uLightning,
    uFlashDir: { value: new THREE.Vector3(0.3, 0.6, -0.7).normalize() },
    uReflPass: G.uReflPass,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tClouds;
      uniform float uTime;
      uniform float uLightning;
      uniform vec3 uFlashDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        // dark zenith, luminous hazy horizon (fog lit by the highway lights and a distant town)
        vec3 zen = vec3(0.0060, 0.0058, 0.0072);
        vec3 hor = vec3(0.0130, 0.0124, 0.0136);
        vec3 col = mix(hor, zen, smoothstep(-0.02, 0.5, h));
        float glow = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(0.4, 0.0, 1.0))), 0.0), 6.0) * smoothstep(0.35, 0.0, h);
        col += glow * vec3(0.016, 0.009, 0.0035);
        // storm clouds on a flattened dome: big rolling forms + mid detail
        vec2 uv = d.xz / max(h + 0.12, 0.05) * 0.042;
        vec2 wind = uTime * vec2(0.0016, 0.0009);
        float c1 = texture2D(tClouds, uv + wind).r;
        float c2 = texture2D(tClouds, uv * 2.6 + vec2(0.31, 0.77) - wind * 1.4).g;
        float c3 = texture2D(tClouds, uv * 0.55 + vec2(0.5) + wind * 0.5).b;
        float n = c1 * 0.6 + c3 * 0.4 + (c2 - 0.5) * 0.35;
        float dens = smoothstep(0.4, 0.64, n);
        // cheap self-shadowing: denser toward the light (the glowing horizon) -> darker face
        vec2 lo = normalize(vec2(0.4, 1.0)) * 0.035;
        float n2 = texture2D(tClouds, uv + wind + lo).r * 0.6 + texture2D(tClouds, uv * 0.55 + vec2(0.5) + wind * 0.5 + lo * 0.55).b * 0.4;
        float lit = clamp(0.5 + (n - n2) * 3.5, 0.0, 1.0);
        float under = smoothstep(0.55, 0.04, h);
        vec3 cloudDark = vec3(0.0125, 0.0120, 0.0133);
        vec3 cloudLit = vec3(0.040, 0.034, 0.034);   // under-lighting: faintly warm, mostly grey-violet
        vec3 cloud = mix(cloudDark, cloudLit, lit * (0.45 + 0.55 * under));
        cloud *= 0.72 + 0.56 * c2;
        float vis = smoothstep(-0.04, 0.12, h);
        col = mix(col, cloud, dens * vis);
        // thin bright rims where clouds break up
        float edge = smoothstep(0.0, 0.3, dens) * (1.0 - smoothstep(0.35, 0.9, dens));
        col += edge * vis * vec3(0.004, 0.0038, 0.0036) * (0.5 + under);
        // the highway lamp corridor lights the cloud deck to the east; the west stays dark
        float eastSky = smoothstep(-0.3, 0.9, dot(normalize(d.xz + vec2(1e-5)), vec2(0.99, -0.12)));
        col *= mix(0.82, 1.75, eastSky);
        // lightning
        float fl = uLightning * (0.25 + 0.75 * pow(max(dot(d, uFlashDir), 0.0), 3.0));
        col += fl * vec3(0.55, 0.6, 0.78) * (0.25 + dens * 2.0) * vis;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.name = 'sky';
  sky.onBeforeRender = (renderer, scene, camera) => {
    sky.position.setFromMatrixPosition(camera.matrixWorld);
    sky.updateMatrixWorld();
  };
  ctx.extra.push(sky);
  return { mesh: sky, uniforms };
}
