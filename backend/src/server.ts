import { createServer } from 'node:http'

import { createApp } from './app.js'
import { env } from './config/env.js'
import { checkpointDatabase, openDatabase, prisma } from './models/prisma.js'
import { reembedStale } from './services/embeddings.service.js'
import * as lessons from './services/explainer.service.js'
import { resumePackaging } from './services/publish.service.js'
import * as documents from './services/resource.service.js'
import { clearUnfinishedUploads } from './services/upload.service.js'
import { attachCallGateway } from './sockets/call.gateway.js'
import { attachChatGateway } from './sockets/chat.gateway.js'
import { attachFunGateway } from './sockets/fun.gateway.js'
import { attachPartyGateway } from './sockets/party.gateway.js'
import { attachPetGateway } from './sockets/pet.gateway.js'
import { attachRoomGateway } from './sockets/room.gateway.js'
import { attachGameGateway } from './sockets/game.gateway.js'
import { attachMusicGateway } from './sockets/music.gateway.js'
import { attachPresenceGateway } from './sockets/presence.gateway.js'
import { attachStudyGateway } from './sockets/study.gateway.js'
import { attachWatchGateway } from './sockets/watch.gateway.js'
import { attachWhiteboardGateway } from './sockets/whiteboard.gateway.js'
import { report } from './utils/contain.js'

const httpServer = createServer(createApp())

/* Node gives a request five minutes to arrive in full, and then cuts it off. A
   film is allowed to be two gigabytes, which on an ordinary connection takes
   far longer. The headers still have a minute, so an idle connection cannot
   hold on by saying nothing. */
httpServer.requestTimeout = 0
/* Longer than the tunnel keeps a connection it is not using. The other way
   round, a request can be sent down one this end has just closed. */
httpServer.keepAliveTimeout = 65_000

/* Everything rides the presence socket — one connection, one handshake, and
   membership checked the same way for all of them. */
const io = attachPresenceGateway(httpServer)
attachWatchGateway(io)
attachMusicGateway(io)
attachChatGateway(io)
attachCallGateway(io)
attachGameGateway(io)
attachStudyGateway(io)
attachWhiteboardGateway(io)
attachFunGateway(io)
attachPartyGateway(io)
attachPetGateway(io)
attachRoomGateway(io)

/**
 * Stop without cutting a save in half.
 *
 * Connections are dropped rather than waited for: every client reconnects by
 * itself, and a film being streamed would hold a restart up for an hour. The
 * database is closed last, once nothing is left that could write to it.
 */
let stopping = false
async function stop(code: number) {
  if (stopping) return
  stopping = true
  setTimeout(() => process.exit(code), 5_000).unref()
  try {
    io.close()
    httpServer.closeAllConnections()
    await prisma.$disconnect()
  } catch (cause) {
    report('could not stop cleanly', cause)
  }
  process.exit(code)
}
process.once('SIGTERM', () => void stop(0))
process.once('SIGINT', () => void stop(0))

/* Something in the background failed with nobody waiting on it. Worth knowing
   about; not worth ending every call, game and film on the server for. */
process.on('unhandledRejection', (cause) => report('a background task failed', cause))
/* This one can have left anything half done, so the only safe thing is a clean
   start — which start-server.sh gives it. */
process.on('uncaughtException', (cause) => {
  report('stopping after an unexpected error', cause)
  void stop(1)
})

await openDatabase()
await clearUnfinishedUploads()
await resumePackaging()
await documents.resumeInterrupted()
await lessons.resumeInterrupted()
setInterval(() => void checkpointDatabase(), 5 * 60_000).unref()

httpServer.listen(env.port, () => {
  console.log(`  COVEN API on http://localhost:${env.port}`)
  /* Documents indexed by an earlier embedding model are brought onto the
     current one, and any an earlier version lost parts of are read again. */
  void reembedStale()
    .then(documents.rereadLosses)
    .catch((cause: unknown) => console.warn('  Could not re-index old documents:', cause instanceof Error ? cause.message : cause))
})
