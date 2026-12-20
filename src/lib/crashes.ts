export type Diagnosis = {
  id: string
  title: string
  explanation: string
  fix: string
  command?: string
  action?: { label: string; to: 'startup' | 'files' | 'plugins' | 'properties' | 'versions' }
  evidence: string[]
}

export type CrashReport = {
  name: string
  size: number
  ago: number
  exception: string
  description: string
  suspected: { name: string; version: string; why: string }[]
  diagnoses: Diagnosis[]
}

export const crashReports: CrashReport[] = [
  {
    name: 'latest.log',
    size: 184_320,
    ago: 22,
    exception: 'java.lang.OutOfMemoryError: Java heap space',
    description: 'The server stopped at 01:38 and restarted on its own 22 seconds later.',
    suspected: [{ name: 'squaremap', version: '1.3.4', why: 'Was rendering the map when memory ran out' }],
    diagnoses: [
      {
        id: 'memory',
        title: 'The server ran out of memory',
        explanation: 'Java used all 8 GiB it was given. That usually comes from a big render job, lots of loaded chunks or a plugin holding on to data.',
        fix: 'Lower the view distance from 10 to 8, or pause squaremap renders during peak hours. If it keeps happening, the server needs more memory.',
        action: { label: 'Open server.properties', to: 'properties' },
        evidence: [
          '[01:37:58 WARN]: [squaremap] Rendering region r.12.-4 (2,048 chunks)',
          "[01:38:04 WARN]: Can't keep up! Is the server overloaded? Running 5012ms or 100 ticks behind",
          '[01:38:11 ERROR]: java.lang.OutOfMemoryError: Java heap space',
          '[01:38:11 ERROR]:   at net.minecraft.world.level.chunk.LevelChunk.<init>(LevelChunk.java:142)',
        ],
      },
    ],
  },
  {
    name: 'crash-2026-12-19_22.14.03-server.txt',
    size: 21_480,
    ago: 1640,
    exception: 'java.lang.NullPointerException: Ticking entity',
    description: 'A mob near the spawn farm broke while the world was ticking, which stopped the whole server.',
    suspected: [{ name: 'MythicMobs', version: '5.6.2', why: 'The broken entity was spawned by it' }],
    diagnoses: [
      {
        id: 'ticking',
        title: 'A broken entity crashes the world',
        explanation: 'One zombie at x 212, y 64, z -88 in world has bad data. Every time that chunk loads, the server crashes again.',
        fix: 'Run this command while nobody is near it, or turn on remove-errored-entities in paper-world-defaults.yml.',
        command: 'kill @e[type=minecraft:zombie,x=212,y=64,z=-88,distance=..2]',
        action: { label: 'Open Paper config', to: 'files' },
        evidence: [
          'Description: Ticking entity',
          'java.lang.NullPointerException: Cannot invoke "MythicMob.getConfig()" because "mob" is null',
          'Entity Type: minecraft:zombie (net.minecraft.world.entity.monster.Zombie)',
          'Entity\'s Exact location: 212.41, 64.00, -88.12',
        ],
      },
      {
        id: 'plugin',
        title: 'MythicMobs is out of date',
        explanation: 'MythicMobs 5.6.2 has a known bug with mobs that lose their config. 5.7.1 fixes it.',
        fix: 'Update MythicMobs, then restart.',
        action: { label: 'Go to plugins', to: 'plugins' },
        evidence: ['at io.lumine.mythic.core.mobs.ActiveMob.tick(ActiveMob.java:318)'],
      },
    ],
  },
  {
    name: 'crash-2026-12-17_09.02.51-server.txt',
    size: 9_120,
    ago: 4380,
    exception: 'java.lang.UnsupportedClassVersionError: class file version 65.0',
    description: 'The server could not start after a plugin was added.',
    suspected: [{ name: 'CoreProtect', version: '23.1', why: 'Built for Java 21' }],
    diagnoses: [
      {
        id: 'java',
        title: 'A plugin needs a newer Java',
        explanation: 'CoreProtect 23.1 is built for Java 21, but the server was starting with Java 17.',
        fix: 'Switch the Java version to 21 under Startup. Paper 1.21 needs it too.',
        action: { label: 'Change Java version', to: 'startup' },
        evidence: [
          'java.lang.UnsupportedClassVersionError: net/coreprotect/CoreProtect has been compiled by a more recent version of the Java Runtime (class file version 65.0),',
          'this version of the Java Runtime only recognizes class file versions up to 61.0',
        ],
      },
    ],
  },
]
