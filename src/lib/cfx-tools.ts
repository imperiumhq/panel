import { reactive } from 'vue'

export type CfgCheck = {
  id: string
  level: 'bad' | 'warn'
  title: string
  body: string
  line: number
  text: string
  fix: string
  done: string
}

export const cfgChecks = reactive<CfgCheck[]>([
  {
    id: 'npwd',
    level: 'bad',
    title: 'Starts npwd, which isn’t installed',
    body: 'FXServer prints an error on every start and qbx_phone stays off without it.',
    line: 41,
    text: 'ensure npwd',
    fix: 'Remove the line',
    done: 'Removed ensure npwd from server.cfg',
  },
  {
    id: 'maxclients',
    level: 'bad',
    title: 'sv_maxclients is higher than your plan',
    body: 'Your plan has 64 slots. Players past 64 get stuck on the loading screen.',
    line: 12,
    text: 'sv_maxclients 128',
    fix: 'Set it to 64',
    done: 'sv_maxclients is now 64',
  },
  {
    id: 'twice',
    level: 'warn',
    title: 'qbx_garages starts twice',
    body: 'It is ensured on its own and again through the [qbx] category. The second start reloads it.',
    line: 47,
    text: 'ensure qbx_garages',
    fix: 'Remove the extra line',
    done: 'Removed the extra ensure qbx_garages',
  },
  {
    id: 'endpoint',
    level: 'warn',
    title: 'Listens on all addresses',
    body: 'endpoint_add_udp uses 0.0.0.0. It works, but binding to your port’s address is safer on shared nodes.',
    line: 3,
    text: 'endpoint_add_udp "0.0.0.0:30120"',
    fix: 'Use 198.51.100.38',
    done: 'Both endpoints now use 198.51.100.38:30120',
  },
])

export const cfgPassed = [
  'endpoint_add_tcp matches port 30120',
  'OneSync is on',
  'mysql_connection_string is set',
  'sv_hostname and sv_projectName are set',
  'The license key lives in startup, not in the file',
  'Every other ensure line points at a real resource',
]

export const fxserver = reactive({
  installed: 12913,
  installing: false,
  lastInstall: '3 weeks ago',
})

export const companion = reactive({
  installed: true,
  version: '1.3.0',
  latest: '1.4.0',
  token: 'imp_cmp_7Qx2LkV9rT4mWp8zN3sHd6Ya',
  seen: 4,
  port: 30120,
})

export const companionPowers = 'the live map, player actions on the Players page and announcements'
