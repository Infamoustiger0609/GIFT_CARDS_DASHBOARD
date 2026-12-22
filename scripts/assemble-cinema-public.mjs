// Builds public-cinema/ for the cinema-only build: ONLY the two cinema cubes plus the
// static assets the cinema pages use (the header logo). Nothing else from public/data ships.
import fs from 'node:fs'
import path from 'node:path'

const src = path.resolve('public')
const out = path.resolve('public-cinema')
const FILES = ['data/cinemaActivationCube.json', 'data/cinemaRedemptionCube.json', 'pvr-inox-logo.jpeg']

fs.rmSync(out, { recursive: true, force: true })
for (const f of FILES) {
  const from = path.join(src, f)
  if (!fs.existsSync(from)) throw new Error(`missing ${from}`)
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true })
  fs.copyFileSync(from, path.join(out, f))
}
console.log(`public-cinema: ${FILES.join(', ')}`)
