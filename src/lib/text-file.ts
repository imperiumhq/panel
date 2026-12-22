import { ApiError } from './api/client'
import { filesApi } from './api/server'
import { isPlainText } from './docs'

export async function readToChange(server: string, file: string) {
  const { content } = await filesApi.read(server, file)
  if (!isPlainText(content)) throw new ApiError(0, 'not_utf8', `${file.split('/').at(-1)} is not saved as UTF-8, so changing it here would break its special characters. Download it, save it as UTF-8 and upload it again.`)
  return content
}
