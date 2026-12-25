import { useEffect, useRef, type RefObject } from 'react'

import { keyOf, type Ink } from '@/features/music/songInk'
import type { Pulse } from '@/features/music/usePulse'
import { calm } from '@/lib/motion'

type Colour = [number, number, number]

const CORNERS = `#version 300 es
in vec2 spot;
void main() { gl_Position = vec4(spot, 0.0, 1.0); }`

/*
 * The whole room, worked out for each point of it. What comes out is light to
 * be added (colour) and how much of the wall behind to cover (alpha).
 */
const ROOM = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 disc;     // x, y, radius
uniform vec3 one;
uniform vec3 two;
uniform float roll;    // squares gone by
uniform float flow;    // beats gone by
uniform float hit;
uniform float drift;   // seconds, for what isn't in time with anything
out vec4 light;
const float TURN = 6.2831853;

/* A chessboard that melts to grey as it gets too small to draw, so nothing shimmers far off. */
float board(vec2 p, vec2 w) {
  vec2 i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * i.x * i.y;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float horizon = size.y * 0.56;
  float drop = size.y - horizon;
  float wide = max(size.x / 8.0, 92.0);
  vec3 sum = vec3(0.0);
  float cover = 0.0;

  if (p.y > horizon) {
    float z = drop / (p.y - horizon);
    vec2 at = vec2((p.x - disc.x) / wide * z, z / 0.3);
    vec2 fine = vec2(z / wide, z * z / drop / 0.3) + 0.001;
    vec2 tile = at + vec2(0.0, roll);
    float pale = board(tile, fine);
    /* Each square is lit as one, until they're too small for it to matter. */
    vec2 whole = floor(tile) + 0.5 - vec2(0.0, roll);
    vec2 place = mix(whole, at, smoothstep(0.25, 0.9, max(fine.x, fine.y)));

    /* One long swell a bar, going out from under the record. */
    float away = length((place - vec2(0.0, 11.0)) * vec2(1.0, 0.75));
    float wave = 0.5 + 0.5 * cos(TURN * (away * 0.085 - flow * 0.25));
    wave = wave * wave * (3.0 - 2.0 * wave);
    /* Slow pools of the two colours, wandering. */
    float pool = 0.5 + 0.25 * sin(place.x * 0.62 + drift * 0.21) + 0.25 * sin(place.y * 0.37 - place.x * 0.3 - drift * 0.16);
    vec3 colour = mix(one, two, smoothstep(0.3, 0.75, pool));
    float fog = exp(-(z - 1.0) * 0.17);
    float heat = (0.2 + 0.55 * wave * (0.55 + 0.45 * pool)) * (1.0 + 0.16 * hit) * exp(-away * 0.035);
    sum += colour * heat * mix(0.42, 1.0, pale) * fog;
    sum += vec3(0.96, 0.93, 0.88) * 0.05 * pale * fog;
    cover = 0.35 * fog;
  }

  /* Light pooled where the floor meets the wall, and round the record. */
  vec2 far = (p - vec2(disc.x, horizon)) / vec2(size.x * 0.5, drop * 0.34);
  sum += one * (0.34 + 0.07 * hit) * exp(-dot(far, far) * 2.2);
  float from = length(p - disc.xy) / max(disc.z, 1.0);
  sum += one * (0.2 + 0.12 * hit) * exp(-max(from - 0.9, 0.0) * 3.2) * step(1.0, disc.z);

  /* Lamps, swinging very slowly. Soft all the way across, with no edge to catch the eye. */
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    float top = size.x * (n + 0.5) / 5.0;
    float foot = top + sin(drift * 0.13 + n * 1.9) * size.x * 0.13;
    float down = p.y / (horizon * 1.3);
    float across = (p.x - mix(top, foot, down)) / (size.x * mix(0.006, 0.075, down));
    sum += mix(one, two, mod(n, 2.0)) * 0.3 * exp(-across * across) * (1.0 - smoothstep(0.0, 1.0, down));
  }

  /* A grain too fine to see, or the long fades would show as stripes. */
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  light = vec4(max(sum + grain / 255.0, 0.0), cover);
}`

/**
 * The room the record plays in: COVEN's board, laid down as a dancefloor.
 *
 * Nothing in here flashes. The floor glides at one speed, one long swell of
 * light a bar rolls out from under the record, and each beat only lifts the
 * light a little, rising and falling. Whatever the song does, what's drawn is
 * eased towards it, so a skip or a tap never makes it jump.
 */
export function Floor({ ink, artwork, read, playing, disc }: { ink: Ink; artwork: string | null; read: () => Pulse; playing: boolean; disc: RefObject<HTMLElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef({ ink, read, playing })
  now.current = { ink, read, playing }
  const wake = useRef<() => void>(() => undefined)

  useEffect(() => {
    const surface = canvas.current
    const gl = surface?.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'low-power' })
    /* Without it there's still the wall. */
    if (!surface || !gl) return
    const program = gl.createProgram()!
    for (const [kind, text] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, ROOM]] as const) {
      const shader = gl.createShader(kind)!
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'spot'), 2, gl.FLOAT, false, 0, 0)
    const put = Object.fromEntries(['size', 'disc', 'one', 'two', 'roll', 'flow', 'hit', 'drift'].map((name) => [name, gl.getUniformLocation(program, name)]))

    const still = calm()
    const s = { frame: 0, then: 0, roll: 0, flow: 0, hit: 0, drift: 0, speed: 0, one: null as Colour | null, two: null as Colour | null, x: 0, y: 0, r: 0 }

    const draw = (time: number) => {
      const passed = s.then ? Math.min(0.1, (time - s.then) / 1000) : 0
      s.then = time
      const { ink: wanted, read: ask, playing: on } = now.current
      const pulse = on && !still ? ask() : { hit: 0, at: s.flow, rate: 0 }
      /* Comes to rest and gets going again, rather than stopping dead. */
      s.speed += (pulse.rate - s.speed) * (1 - Math.exp(-passed * 2.5))
      s.roll = (s.roll + passed * s.speed * 0.34) % 1000
      s.drift += passed * (0.25 + 0.75 * Math.min(1, s.speed))
      /* The swell goes at the song's speed and is only leaned towards the bar, never put there. */
      const off = pulse.at - s.flow
      s.flow += passed * s.speed + (off - 4 * Math.round(off / 4)) * (1 - Math.exp(-passed * 1.5))
      s.hit += (pulse.hit - s.hit) * (1 - Math.exp(-passed / 0.03))

      const goal = [keyOf(wanted).colour, keyOf({ hue: wanted.hue2, chroma: wanted.chroma2 }).colour] as [Colour, Colour]
      const by = s.one && !still ? 1 - Math.exp(-passed * 2) : 1
      s.one = goal[0].map((value, i) => { const was = s.one?.[i] ?? value; return was + (value - was) * by }) as Colour
      s.two = goal[1].map((value, i) => { const was = s.two?.[i] ?? value; return was + (value - was) * by }) as Colour

      /* Where the record is laid out, not where it's got to, so its own swell doesn't shake the room. */
      const box = disc.current?.getBoundingClientRect()
      if (box?.width) {
        const own = surface.getBoundingClientRect()
        const ease = s.r && !still ? 1 - Math.exp(-passed * 9) : 1
        s.x += (box.left + box.width / 2 - own.left - s.x) * ease
        s.y += (box.top + box.height / 2 - own.top - s.y) * ease
        s.r += (disc.current!.offsetWidth / 2 - s.r) * ease
      } else {
        s.x = surface.clientWidth / 2
        s.r = 0
      }
      gl.uniform2f(put.size!, surface.width, surface.height)
      gl.uniform3f(put.disc!, s.x, s.y, s.r)
      gl.uniform3f(put.one!, s.one[0] / 255, s.one[1] / 255, s.one[2] / 255)
      gl.uniform3f(put.two!, s.two[0] / 255, s.two[1] / 255, s.two[2] / 255)
      gl.uniform1f(put.roll!, s.roll)
      gl.uniform1f(put.flow!, s.flow % 4000)
      gl.uniform1f(put.hit!, s.hit)
      gl.uniform1f(put.drift!, s.drift)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      disc.current?.style.setProperty('--beat', s.hit.toFixed(3))
    }
    const loop = (time: number) => {
      draw(time)
      /* Paused, it settles and then stops asking for frames. */
      s.frame = !still && (now.current.playing || s.speed > 0.01) ? requestAnimationFrame(loop) : 0
    }
    wake.current = () => { if (!s.frame) { s.then = 0; s.frame = requestAnimationFrame(loop) } }
    const watcher = new ResizeObserver(() => {
      /* One dot a point is plenty: it's all soft light. */
      surface.width = surface.clientWidth
      surface.height = surface.clientHeight
      gl.viewport(0, 0, surface.width, surface.height)
      draw(performance.now())
    })
    watcher.observe(surface)
    wake.current()
    return () => {
      cancelAnimationFrame(s.frame)
      watcher.disconnect()
      wake.current = () => undefined
    }
  }, [disc])
  useEffect(() => wake.current(), [ink, playing])

  return (
    <div aria-hidden className="floor">
      <div className="floor-haze">{artwork && <img key={artwork} src={artwork} alt="" className="arrive" />}</div>
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <span className="floor-shade" />
    </div>
  )
}
