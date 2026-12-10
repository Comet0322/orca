import { spawn, type SpawnOptions } from 'node:child_process'
import { spawnProcess } from '@orca/process-host'

export function spawnDetached(command: string, args: string[], options: SpawnOptions): void {
  // Node refuses to spawn .cmd/.bat directly; process-host builds the cmd.exe line.
  const child =
    process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(command)
      ? spawnProcess({
          program: command,
          args,
          env: options.env,
          detached: true,
          stdio: 'ignore'
        })
      : spawn(command, args, { detached: true, stdio: 'ignore', ...options })
  // Handle asynchronous spawn errors; openOrca reports startup failure via its timeout.
  child.once('error', () => {})
  child.unref()
}
