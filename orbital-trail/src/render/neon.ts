import { AdditiveBlending, Color, ShaderMaterial, type IUniform } from 'three';

/** Shared by the tube and its halo, so that both show the same pulses. */
export interface NeonUniforms {
  [name: string]: IUniform;
  color: IUniform<Color>;
  time: IUniform<number>;
  /** `along` value at the rider. */
  head: IUniform<number>;
  /** How white-hot the newest part is, from 0 to 1. */
  heat: IUniform<number>;
}

export function neonUniforms(color: number): NeonUniforms {
  return {
    color: { value: new Color(color) },
    time: { value: 0 },
    head: { value: 0 },
    heat: { value: 1 },
  };
}

const vertexShader = /* glsl */ `
  uniform float inflate;
  attribute float along;
  varying float vFacing;
  varying float vAlong;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position + normal * inflate, 1.0);
    // 1 where the tube faces the camera, 0 at its outline.
    vFacing = max(0.0, dot(normalize(normalMatrix * normal), normalize(-viewPosition.xyz)));
    vAlong = along;
    gl_Position = projectionMatrix * viewPosition;
  }`;

const pulse = /* glsl */ `
  uniform vec3 color;
  uniform float time;
  uniform float head;
  uniform float heat;
  varying float vFacing;
  varying float vAlong;
  // Light running towards the rider, with a short front and a long tail.
  float pulse() {
    float wave = fract(vAlong * 0.022 - time * 0.7);
    return pow(wave, 4.0) * (1.0 - smoothstep(0.86, 1.0, wave)) * 1.6;
  }`;

/**
 * A neon tube: white-hot in the middle, saturated at the edges. The light is painted on instead of
 * calculated from lamps, which makes it cheaper than the standard materials.
 */
export function createNeonTube(uniforms: NeonUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, inflate: { value: 0 } },
    vertexShader,
    fragmentShader: /* glsl */ `
      ${pulse}
      void main() {
        float light = pulse();
        float hot = heat * exp((vAlong - head) * 0.09);
        float core = smoothstep(0.62, 1.0, vFacing);
        // The newest part glows all over. Right behind the rider it is mostly seen from the side.
        vec3 glass = color * mix(0.4 + 0.6 * hot, 1.0, smoothstep(0.0, 0.7, vFacing));
        float white = core * (0.5 + 0.5 * light) + hot * (0.3 + 0.45 * vFacing);
        gl_FragColor = vec4(mix(glass + color * light * 0.4, vec3(1.0), min(white, 0.95)), 1.0);
      }`,
  });
}

/** Soft light around the tube. It uses the same geometry, only thicker. HIGH quality only. */
export function createNeonHalo(uniforms: NeonUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, inflate: { value: 0.34 } },
    vertexShader,
    fragmentShader: /* glsl */ `
      ${pulse}
      void main() {
        float hot = heat * exp((vAlong - head) * 0.09);
        float strength = vFacing * vFacing * (0.26 + 0.34 * pulse() + 0.25 * hot);
        gl_FragColor = vec4(color * strength, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}
