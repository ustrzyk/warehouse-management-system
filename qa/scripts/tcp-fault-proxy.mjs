// QA-only TCP fault-injection proxy (TLS passes through untouched).
// Usage: node tcp-fault-proxy.mjs [listenPort=7170] [targetPort=7163] [controlPort=7171]
// Control: GET http://127.0.0.1:<controlPort>/mode?m=pass|drop-response|refuse
//          GET http://127.0.0.1:<controlPort>/status
import net from 'node:net'
import http from 'node:http'

const listenPort = Number(process.argv[2] ?? 7170)
const targetPort = Number(process.argv[3] ?? 7163)
const controlPort = Number(process.argv[4] ?? 7171)

let mode = 'pass'
const connections = new Set()
const stats = { accepted: 0, refused: 0, upBytes: 0, downBytes: 0, droppedDownBytes: 0 }

// Obsługuję systemu magazynowego.
function log(message) {
  console.log(`${new Date().toISOString()} ${message}`)
}

const server = net.createServer(client => {
  if (mode === 'refuse') {
    stats.refused++
    log('refused connection')
    client.destroy()
    return
  }

  stats.accepted++
  const upstream = net.connect(targetPort, '127.0.0.1')
  const entry = { client, upstream, tainted: false }
  connections.add(entry)

  client.on('data', chunk => {
    stats.upBytes += chunk.length
    upstream.write(chunk)
  })

  upstream.on('data', chunk => {
    if (mode === 'drop-response') {
      entry.tainted = true
      stats.droppedDownBytes += chunk.length
      log(`dropped ${chunk.length} response bytes`)
      return
    }
    stats.downBytes += chunk.length
    client.write(chunk)
  })

  // Obsługuję systemu magazynowego.
  const close = () => {
    connections.delete(entry)
    client.destroy()
    upstream.destroy()
  }

  client.on('close', close)
  upstream.on('close', close)
  client.on('error', close)
  upstream.on('error', close)
})

server.listen(listenPort, '127.0.0.1', () => {
  log(`proxy 127.0.0.1:${listenPort} -> 127.0.0.1:${targetPort}`)
})

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/mode') {
      const next = url.searchParams.get('m')
      if (!['pass', 'drop-response', 'refuse'].includes(next)) {
        res.writeHead(400).end('bad mode')
        return
      }
      mode = next
      if (mode !== 'drop-response') {
        // TLS streams with dropped records are unusable; force reconnects.
        for (const entry of connections) {
          if (entry.tainted || mode === 'refuse') {
            entry.client.destroy()
            entry.upstream.destroy()
          }
        }
      }
      log(`mode=${mode}`)
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ mode, open: connections.size, ...stats }))
  })
  .listen(controlPort, '127.0.0.1', () => {
    log(`control http://127.0.0.1:${controlPort}`)
  })
