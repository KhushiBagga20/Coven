let answer: boolean | null = null

/** Whether this device can draw 3D at all. Asked once; the test context is let go. */
export function canRender3D(): boolean {
  if (answer !== null) return answer
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null
    answer = gl !== null
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    answer = false
  }
  return answer
}
