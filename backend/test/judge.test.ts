import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { describe, it } from 'node:test'

/* What runs inside the judge's container, given programs that do not behave. */

type Run = {
  compileError: string | null
  results: { stdout: string; stderr: string; error: string | null; ms: number }[]
}

const SCRIPT = path.resolve(import.meta.dirname, '../judge/run.py')
const canRun = spawnSync('python3', ['--version']).status === 0

function judge(code: string, inputs: string[], limit = 2): Run {
  const done = spawnSync('python3', [SCRIPT], {
    input: JSON.stringify({ language: 'python', code, inputs, limit }),
    encoding: 'utf8',
    maxBuffer: 50_000_000,
  })
  assert.equal(done.status, 0, done.stderr)
  return JSON.parse(done.stdout) as Run
}

describe('the code judge', { skip: !canRun }, () => {
  it('runs a program once for each input', () => {
    const { results } = judge('print(int(input()) * 2)', ['21', '4'])
    assert.deepEqual(results.map((run) => run.stdout.trim()), ['42', '8'])
  })

  it('stops a program that prints for ever, and says why', () => {
    const { results } = judge('while True: print("x" * 1000)', ['1'], 5)
    assert.match(results[0]!.error!, /printed far too much/i)
    assert.ok(results[0]!.stdout.length < 200_000)
  })

  it('stops a program that never ends', () => {
    assert.match(judge('while True: pass', ['1'], 1).results[0]!.error!, /longer than/i)
  })

  it('does not wait for something the program left running', () => {
    const started = Date.now()
    const { results } = judge('import subprocess; subprocess.Popen(["sleep", "20"]); print("done")', [''])
    assert.equal(results[0]!.stdout.trim(), 'done')
    assert.ok(Date.now() - started < 5_000)
  })
})
