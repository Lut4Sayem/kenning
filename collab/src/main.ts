import { loadConfig } from './config.js'
import { log } from './log.js'
import { createServer } from './server.js'
import { springApi } from './spring.js'

const config = loadConfig(process.env)
// Test-only: e2e runs lower the live size limit to reach "board full" quickly.
const maxStateBytes = Number(process.env.COLLAB_MAX_STATE_BYTES) || undefined
await createServer(config, springApi(config), maxStateBytes ? { maxStateBytes } : {}).listen()
log('listening', { port: config.port })
