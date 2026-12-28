// A fake MCP app on 127.0.0.1 that is also its own authorization server, for the sign-in tests.

import { z } from 'zod'

export type Hit = {
  method: string
  path: string
  body: URLSearchParams | Record<string, unknown> | null
}

export function form(body: Hit['body']): URLSearchParams {
  if (!(body instanceof URLSearchParams)) {
    throw new Error('expected a form body')
  }
  return body
}

export function registration(body: Hit['body']): Record<string, unknown> & { scope?: string } {
  if (!body || body instanceof URLSearchParams) {
    throw new Error('expected a JSON body')
  }
  return z.looseObject({ scope: z.string().optional() }).parse(body)
}
