const tidy = (path: string) => path.trim().replace(/\/+$/, '') || '/'

export function allows(allowed: string[], source: string) {
  const want = tidy(source)
  return allowed.some((folder) => {
    const open = tidy(folder)
    return want === open || want.startsWith(open === '/' ? '/' : `${open}/`)
  })
}
