import { Color, DoubleSide, FrontSide, Matrix4, ShaderMaterial, Vector3, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three'

import { INKS, luminance, mix } from './inks'

/**
 * Everything in 3D is inked with this one shader.
 *
 * Two flat tones with a clean edge between them, and a hairline contour in
 * paper where a dark shape turns away from you, so two black sleeves crossing
 * still read as two sleeves. It is the trick a screen print uses.
 *
 * The edges are smoothed by exactly one pixel inside the shader. Textures and
 * shadow maps cannot do that, and their crawling edges are what made figures
 * shimmer when they moved. No scene lights are involved, so a figure is the
 * same colours everywhere it appears.
 */
export type Pattern = 'plain' | 'stripe' | 'check' | 'spot'
const PATTERNS: Record<Pattern, number> = { plain: 0, stripe: 1, check: 2, spot: 3 }

/** Light from the upper left, slightly in front. Every picture agrees on this. */
export const LIGHT = new Vector3(-0.62, 0.78, 0.5).normalize()

const vertexShader = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main() {
  vUv = uv;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vNormal = normalize(normalMatrix * objectNormal);
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  vView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`

const fragmentShader = /* glsl */ `
uniform vec3 uLit, uShade, uLit2, uShade2, uLine, uLight;
uniform float uPattern, uContour, uEdge, uGrain;
uniform vec2 uRepeat, uShift;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float band(float value, float edge) {
  float w = fwidth(value) * 0.75 + 1e-5;
  return smoothstep(edge - w, edge + w, value);
}

void main() {
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 l = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
  float d = dot(n, l);
  float speck = hash(floor(gl_FragCoord.xy / 1.5)) - 0.5;
  float lit = band(d + speck * uGrain, uEdge);

  float other = 0.0;
  if (uPattern > 0.5) {
    vec2 p = vUv * uRepeat + uShift;
    if (uPattern < 1.5) {
      float s = abs(fract(p.y) - 0.5);
      other = band(s, 0.26);
    } else if (uPattern < 2.5) {
      vec2 w = fwidth(p) * 0.75 + 1e-5;
      vec2 q = abs(fract(p * 0.5) - 0.5);
      vec2 s = smoothstep(0.25 - w * 0.5, 0.25 + w * 0.5, q);
      other = abs(s.x - s.y);
    } else {
      vec2 cell = vec2(p.x + floor(p.y) * 0.5, p.y);
      other = 1.0 - band(length(fract(cell) - 0.5), 0.25);
    }
  }
  vec3 colour = mix(mix(uShade, uLit, lit), mix(uShade2, uLit2, lit), other);

  if (uContour > 0.0) {
    float facing = dot(n, normalize(vView));
    float w = fwidth(facing);
    /* About the same width on a head and a finger: measured in pixels, capped by shape. */
    float line = 1.0 - smoothstep(0.0, 1.0, (facing - min(w * uContour, 0.34)) / (w + 1e-5));
    colour = mix(colour, uLine, line);
  }
  gl_FragColor = vec4(colour, 1.0);
}`

const cache = new Map<string, ShaderMaterial>()
const raw = (hex: string) => new Color().setStyle(hex, 'srgb-linear' as never)

export type InkOptions = {
  /** The tone in shade. Left out, it is the colour sunk most of the way to black. */
  shade?: string
  pattern?: Pattern
  /** A pattern's second colour. */
  second?: string
  repeat?: [number, number]
  /** Contour width in pixels. 0 for none. */
  contour?: number
  line?: string
  /** Where light turns to shade. Higher is more shade. */
  edge?: number
  /** Speckle where the tones meet, for still pictures. It would boil if it moved. */
  grain?: number
  inside?: boolean
}

export const shadeOf = (colour: string) => mix(colour, colour === INKS.ink ? '#000000' : INKS.ink, luminance(colour) > 0.7 ? 0.3 : 0.5)

/** The second colour that always sits well in a pattern. */
export const partnerOf = (colour: string) => (luminance(colour) > 0.55 ? INKS.ink : INKS.card)

/** Materials are shared by what they look like, so a full room is a few dozen. */
export function ink(colour: string, options: InkOptions = {}): ShaderMaterial {
  const key = colour + JSON.stringify(options)
  let material = cache.get(key)
  if (material) return material
  const second = options.second ?? partnerOf(colour)
  material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: options.inside ? DoubleSide : FrontSide,
    uniforms: {
      uLit: { value: raw(colour) },
      uShade: { value: raw(options.shade ?? shadeOf(colour)) },
      uLit2: { value: raw(second) },
      uShade2: { value: raw(shadeOf(second)) },
      uLine: { value: raw(options.line ?? (luminance(colour) > 0.62 ? INKS.ink : INKS.paper)) },
      uLight: { value: LIGHT },
      uPattern: { value: PATTERNS[options.pattern ?? 'plain'] },
      uRepeat: { value: options.repeat ?? [1, 1] },
      uShift: { value: [0, 0] },
      uContour: { value: options.contour ?? 0 },
      uEdge: { value: options.edge ?? 0.08 },
      uGrain: { value: options.grain ?? 0 },
    },
  })
  cache.set(key, material)
  return material
}

/** One flat colour, no shading: shadows, labels, anything already a shape. */
export const flat = (colour: string, inside = false) => ink(colour, { shade: colour, inside })

/** Squashes the world onto the floor along the light. */
const SHADOW = (() => {
  const { x, y, z } = LIGHT
  const lift = 0.002
  return new Matrix4().set(1, -x / y, 0, (x / y) * lift, 0, 0, 0, lift, 0, -z / y, 1, (z / y) * lift, 0, 0, 0, 1)
})()

/**
 * Draws a picture in three passes: the ground, the shadows, the things.
 *
 * The shadow of a thing is the thing itself, pressed flat and filled with one
 * colour, so its edge is as clean as any other. The pressing is done to the
 * camera rather than to the objects, because bones cannot be flattened.
 */
export function printScene(gl: WebGLRenderer, scene: Scene, camera: Camera, ground: Object3D, cast: Object3D, shadow: string | null) {
  gl.autoClear = false
  gl.clear()
  cast.visible = false
  ground.visible = true
  gl.render(scene, camera)
  cast.visible = true
  ground.visible = false
  if (shadow) {
    gl.clearDepth()
    camera.updateMatrixWorld()
    const view = camera.matrixWorldInverse.clone()
    camera.matrixWorldAutoUpdate = false
    camera.matrixWorldInverse.multiply(SHADOW)
    scene.overrideMaterial = flat(shadow, true)
    gl.render(scene, camera)
    scene.overrideMaterial = null
    camera.matrixWorldInverse.copy(view)
    camera.matrixWorldAutoUpdate = true
    gl.clearDepth()
  }
  gl.render(scene, camera)
  ground.visible = true
}
