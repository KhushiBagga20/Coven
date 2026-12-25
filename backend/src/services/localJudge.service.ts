import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'

import { env } from '../config/env.js'
import { HttpError } from '../utils/HttpError.js'
import { lane } from '../utils/lane.js'

/**
 * Running code on the server's own machine, in a throwaway container.
 *
 * The public judge is a queue shared with the internet: about thirty seconds
 * a run. This is the same job done here — every submission gets a fresh
 * container from the image in backend/judge, which compiles once and runs each
 * case against a clock. Java compiles and runs ten cases in under a second.
 *
 * The container is where the safety is, so every limit is set on it rather
 * than trusted to the code inside: no network at all, a read-only filesystem
 * with a small scratch /tmp, capped memory (no swap), capped CPU, capped
 * processes (a fork bomb stops at the ceiling), every Linux capability
 * dropped, no privilege escalation, and a user that is nobody. It is thrown
 * away afterwards, so nothing one submission does is there for the next.
 */

export const LOCAL_LANGUAGES = ['python', 'javascript', 'java', 'cpp', 'c']

export type LocalResult = { stdout: string; stderr: string; error: string | null; ms: number }
export type LocalRun = { compileError: string | null; results: LocalResult[] }

/** The docker binary or image is missing, or the daemon is not running. */
export class JudgeUnavailable extends Error {}

const RUN_TIMEOUT_MS = 90_000
const CASE_LIMIT_SECONDS = 5

export function available() {
  return Boolean(env.judge.dockerImage)
}

export function supports(language: string) {
  return available() && LOCAL_LANGUAGES.includes(language)
}

/* Each of these is given two of the machine's cores and half a gigabyte. A
   class pressing Submit together would otherwise take all of both from every
   call, game and film on the server. */
const inTurn = lane({
  width: 2,
  waiting: 10,
  full: () => HttpError.unavailable('A lot of code is being run right now. Try again in a moment.'),
})

export function runLocally(language: string, code: string, inputs: string[]): Promise<LocalRun> {
  return inTurn(() => runContainer(language, code, inputs))
}

/** 128 + SIGKILL: what a container that ran out of memory exits with. */
const KILLED = 137

function runContainer(language: string, code: string, inputs: string[]): Promise<LocalRun> {
  const name = `coven-judge-${randomUUID().slice(0, 12)}`
  const args = [
    'run',
    '--rm',
    '-i',
    '--name',
    name,
    '--network',
    'none',
    '--memory',
    '512m',
    '--memory-swap',
    '512m',
    '--cpus',
    '2',
    '--pids-limit',
    '256',
    '--read-only',
    '--tmpfs',
    '/tmp:rw,exec,size=64m',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges',
    env.judge.dockerImage || 'coven-judge',
  ]

  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 20_000_000) stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 20_000) stderr += chunk.toString('utf8')
    })

    const timer = setTimeout(() => {
      /* Killing the client does not stop the container; asking docker does. */
      spawn('docker', ['kill', name], { stdio: 'ignore' }).on('error', () => undefined)
      child.kill('SIGKILL')
      reject(new Error('The judge did not finish in time.'))
    }, RUN_TIMEOUT_MS)

    child.on('error', (cause) => {
      clearTimeout(timer)
      reject(new JudgeUnavailable(`docker could not be started: ${cause.message}`))
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      try {
        resolve(JSON.parse(stdout) as LocalRun)
      } catch {
        /* Only 137 says it was killed from outside. Anything else is docker
           itself: no daemon, no image — it exits with 1 or 125 for those,
           depending on its version. That is not the program's doing. */
        if (code !== KILLED) {
          return reject(new JudgeUnavailable(`The local judge did not run (exit ${code}). ${stderr.trim().slice(0, 300)}`))
        }
        /* It started, and was stopped before it could answer. Only the program
           inside can do that — and sent to another judge, it would do it there. */
        resolve({ compileError: 'The program used too much memory, and was stopped.', results: [] })
      }
    })

    child.stdin.on('error', () => undefined)
    child.stdin.end(JSON.stringify({ language, code, inputs, limit: CASE_LIMIT_SECONDS }))
  })
}
