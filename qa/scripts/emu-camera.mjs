// Minimal gRPC (h2c) client for the Android Emulator virtual scene camera.
// Usage:
//   node emu-camera.mjs get
//   node emu-camera.mjs set position|rotation <x> <y> <z>
//   node emu-camera.mjs rotate <xDeg> <yDeg>
//   node emu-camera.mjs velocity <x> <y> <z> [durationMs]
// The gRPC token is read from the emulator discovery file and never printed.
import http2 from 'node:http2'
import fs from 'node:fs'
import path from 'node:path'

const runningDir = path.join(process.env.LOCALAPPDATA, 'Temp', 'avd', 'running')
const iniFile = fs.readdirSync(runningDir).find(name => /^pid_\d+\.ini$/.test(name))
if (!iniFile) throw new Error('No running emulator discovery file found.')
const ini = Object.fromEntries(
  fs.readFileSync(path.join(runningDir, iniFile), 'utf8')
    .split(/\r?\n/)
    .filter(line => line.includes('='))
    .map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
)

// Obsługuję systemu magazynowego.
function floatFields(values) {
  const parts = []
  values.forEach((value, index) => {
    const field = Buffer.alloc(5)
    field[0] = ((index + 1) << 3) | 5
    field.writeFloatLE(value, 1)
    parts.push(field)
  })
  return Buffer.concat(parts)
}

// Obsługuję systemu magazynowego.
function call(method, message) {
  return new Promise((resolve, reject) => {
    const client = http2.connect(`http://127.0.0.1:${ini['grpc.port']}`)
    client.on('error', reject)
    const frame = Buffer.alloc(5 + message.length)
    frame.writeUInt32BE(message.length, 1)
    message.copy(frame, 5)
    const request = client.request({
      ':method': 'POST',
      ':path': `/android.emulation.control.EmulatorController/${method}`,
      'content-type': 'application/grpc',
      te: 'trailers',
      authorization: `Bearer ${ini['grpc.token']}`,
    })
    let status = null
    let statusMessage = ''
    request.on('response', headers => {
      if (headers['grpc-status'] !== undefined) {
        status = headers['grpc-status']
        statusMessage = headers['grpc-message'] ?? ''
      }
    })
    request.on('trailers', trailers => {
      status = trailers['grpc-status']
      statusMessage = trailers['grpc-message'] ?? ''
    })
    const chunks = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => {
      client.close()
      const body = Buffer.concat(chunks)
      resolve({ method, status, message: decodeURIComponent(statusMessage), body: body.length > 5 ? body.subarray(5) : Buffer.alloc(0) })
    })
    request.on('error', error => {
      client.close()
      reject(error)
    })
    request.end(frame)
  })
}

// Obsługuję systemu magazynowego.
function readVarint(buffer, offset) {
  let result = 0
  let shift = 0
  let position = offset
  while (true) {
    const byte = buffer[position++]
    result += (byte & 0x7f) * 2 ** shift
    if ((byte & 0x80) === 0) return [result, position]
    shift += 7
  }
}

// Obsługuję systemu magazynowego.
function decodeParameterFloats(buffer) {
  const floats = []
  let offset = 0
  while (offset < buffer.length) {
    const [key, next] = readVarint(buffer, offset)
    offset = next
    const field = Math.floor(key / 8)
    const wire = key & 7
    if (wire === 0) {
      offset = readVarint(buffer, offset)[1]
    } else if (wire === 5) {
      offset += 4
    } else if (wire === 2) {
      const [length, start] = readVarint(buffer, offset)
      const payload = buffer.subarray(start, start + length)
      if (field === 3) {
        const [innerKey, innerStart] = readVarint(payload, 0)
        if (innerKey === 10) {
          const [dataLength, dataStart] = readVarint(payload, innerStart)
          for (let index = 0; index < dataLength; index += 4) floats.push(payload.readFloatLE(dataStart + index))
        }
      }
      offset = start + length
    } else {
      break
    }
  }
  return floats
}

// Obsługuję systemu magazynowego.
function physicalModelMessage(target, values) {
  const parts = [Buffer.from([0x08, target])]
  if (values) {
    const data = Buffer.alloc(values.length * 4)
    values.forEach((value, index) => data.writeFloatLE(value, index * 4))
    const parameter = Buffer.concat([Buffer.from([0x0a, data.length]), data])
    parts.push(Buffer.from([0x1a, parameter.length]), parameter)
  }
  return Buffer.concat(parts)
}

const physicalTargets = { position: 0, rotation: 1 }

const [command, ...args] = process.argv.slice(2)
const numbers = args.map(Number)
// Przekształcam dane dotyczące: systemu magazynowego.
const toRad = degrees => (degrees * Math.PI) / 180

if (command === 'get') {
  const result = {}
  for (const [name, target] of Object.entries(physicalTargets)) {
    const response = await call('getPhysicalModel', physicalModelMessage(target))
    result[name] = decodeParameterFloats(response.body).map(value => Number(value.toFixed(3)))
  }
  console.log(JSON.stringify(result))
} else if (command === 'set' && args[0] in physicalTargets) {
  const values = numbers.slice(1, 4).map(value => value || 0)
  const response = await call('setPhysicalModel', physicalModelMessage(physicalTargets[args[0]], values))
  console.log(JSON.stringify({ method: response.method, status: response.status, message: response.message }))
} else if (command === 'rotate') {
  console.log(JSON.stringify(await call('rotateVirtualSceneCamera', floatFields([toRad(numbers[0] || 0), toRad(numbers[1] || 0), 0]))))
} else if (command === 'velocity') {
  const [x = 0, y = 0, z = 0, durationMs = 0] = numbers
  console.log(JSON.stringify(await call('setVirtualSceneCameraVelocity', floatFields([x, y, z]))))
  if (durationMs > 0) {
    await new Promise(done => setTimeout(done, durationMs))
    console.log(JSON.stringify(await call('setVirtualSceneCameraVelocity', floatFields([0, 0, 0]))))
  }
} else {
  console.error('Usage: node emu-camera.mjs get | set position|rotation <x> <y> <z> | rotate <xDeg> <yDeg> | velocity <x> <y> <z> [durationMs]')
  process.exit(2)
}
