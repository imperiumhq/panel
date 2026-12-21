import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupPorts, isIp, rangeText, readPorts, type Port } from '../src/lib/admin/ports.ts'

const port = (port: number, o: Partial<Port> = {}): Port => ({ id: String(port), ip: '10.0.0.1', alias: null, port, note: '', server: null, ...o })

test('ports next to each other become one range, split by address, alias and dedicated', () => {
  const g = groupPorts([port(25567), port(25565), port(25566, { server: { id: 'a', name: 'A' } }), port(25568, { alias: 'play.example.com' }), port(25569, { dedicated: true }), port(25565, { ip: '9.0.0.1' }), port(25580, { reserved: true })])
  assert.deepEqual(g.map((x) => [x.ip, rangeText(x), x.used]), [['9.0.0.1', '25565', 0], ['10.0.0.1', '25565-25567', 1], ['10.0.0.1', '25568', 0], ['10.0.0.1', '25569', 0], ['10.0.0.1', '25580', 1]])
  assert.equal(g[1]!.ports.length, 3)
})

test('typed ports are read as numbers and ranges', () => {
  assert.deepEqual(readPorts('25565 - 25570, 27015\n30000'), { ranges: [{ from: 25565, to: 25570 }, { from: 27015, to: 27015 }, { from: 30000, to: 30000 }], bad: [], total: 8 })
  assert.deepEqual(readPorts('80, 25570-25565, abc, 70000').bad, ['80', '25570-25565', 'abc', '70000'])
  assert.equal(readPorts('  ').total, 0)
})

test('addresses can be IPv4 or IPv6', () => {
  assert.deepEqual(['203.0.113.4', '2001:db8::1', 'example.com', 'node:1'].map(isIp), [true, true, false, false])
})
