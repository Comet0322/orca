import type { Server as NetServer } from 'node:net'

export function listeningPort(server: NetServer): number {
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('Expected TCP server address')
  }
  return address.port
}
