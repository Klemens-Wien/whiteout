/**
 * Compiles the hand-written particle shaders offline (glslangValidator, package glslang-tools). Finds syntax errors only, says nothing about the look.
 *   node --experimental-strip-types tools/check-shaders.ts
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const HEAD = { vert: 'precision highp float;\nuniform mat4 modelViewMatrix, projectionMatrix, viewMatrix, modelMatrix; uniform vec3 cameraPosition; attribute vec3 position;\n', frag: 'precision highp float;\n' }
const source = readFileSync(new URL('../src/render/world/particles.ts', import.meta.url), 'utf8')
let failed = false
for (const [stage, name] of [['vert', 'VERTEX'], ['frag', 'FRAGMENT']] as const) {
  const body = new RegExp(`const ${name} = /\\* glsl \\*/ \`([^\`]+)\``).exec(source)?.[1]
  if (!body) throw new Error(`${name} not found`)
  const run = spawnSync('glslangValidator', ['--stdin', '-S', stage], { input: `#version 100\n${HEAD[stage]}${body}`, encoding: 'utf8' })
  console.log(name, run.status === 0 ? 'ok' : `failed\n${run.stdout}`)
  failed ||= run.status !== 0
}
process.exit(failed ? 1 : 0)
