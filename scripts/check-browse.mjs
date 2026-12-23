import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const code = ts.transpileModule(readFileSync('src/lib/browse.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { NZ_ENABLED, matchesBrowseType, searchTypesFor } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
assert.equal(NZ_ENABLED, true)
assert.deepEqual(searchTypesFor('nz'), ['route', 'water', 'rainfall'])
assert.ok(searchTypesFor('tw').includes('hotSpring'))
const types = ['溪降', '野溪溫泉', '溯溪', undefined]
assert.deepEqual(types.filter(type => matchesBrowseType(type, 'route')), ['溪降'])
assert.deepEqual(types.filter(type => matchesBrowseType(type, 'hotSpring')), ['野溪溫泉'])
assert.deepEqual(types.filter(type => matchesBrowseType(type, 'search')), ['溪降', '野溪溫泉'])
assert.deepEqual(types.filter(type => matchesBrowseType(type, 'hydrology')), ['溪降'])
console.log('Taiwan route categories and NZ visibility passed.')

assert.deepEqual(types.filter(type => matchesBrowseType(type, 'search', ['hotSpring'])), ['野溪溫泉'])
assert.deepEqual(types.filter(type => matchesBrowseType(type, 'search', ['route'])), ['溪降'])
assert.deepEqual(types.filter(type => matchesBrowseType(type, 'search', ['water', 'rainfall'])), [])
assert.equal(matchesBrowseType('野溪溫泉', 'hotSpring', ['route']), true)
