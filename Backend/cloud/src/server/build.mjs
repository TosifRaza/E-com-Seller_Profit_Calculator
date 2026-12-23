import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const serverRoot = path.dirname(fileURLToPath(import.meta.url))
const cloudRoot = path.resolve(serverRoot, '../..')
const projectRoot = path.resolve(cloudRoot, '../..')
const frontendRoot = path.join(projectRoot, 'Frontend')
const outputRoot = path.join(cloudRoot, 'dist')

execFileSync(process.execPath, [path.join(frontendRoot, 'build', 'dashboard.cjs')], {
  cwd: cloudRoot,
  stdio: 'inherit',
})

const html = fs
  .readFileSync(path.join(frontendRoot, 'offline', 'SellerProfit_Dashboard.html'), 'utf8')
  .replace('<script>', '<script>window.__SELLER_CLOUD__=true;')
const schema = fs
  .readFileSync(path.join(frontendRoot, 'src', 'models', 'defaults.js'), 'utf8')
  .replaceAll('export const', 'const')
const middleware = fs.readFileSync(path.join(cloudRoot, 'src', 'middleware', 'http.mjs'), 'utf8')
const models = fs.readFileSync(path.join(cloudRoot, 'src', 'models', 'library-record.mjs'), 'utf8')

fs.rmSync(outputRoot, { recursive: true, force: true })
fs.mkdirSync(path.join(outputRoot, 'server'), { recursive: true })
fs.mkdirSync(path.join(outputRoot, '.openai'), { recursive: true })
fs.cpSync(path.join(cloudRoot, 'db', 'migrations'), path.join(outputRoot, 'drizzle'), {
  recursive: true,
})

const hosting = path.join(cloudRoot, '.openai', 'hosting.json')
if (fs.existsSync(hosting))
  fs.copyFileSync(hosting, path.join(outputRoot, '.openai', 'hosting.json'))

fs.writeFileSync(
  path.join(outputRoot, 'server', 'index.js'),
  'const html=' +
    JSON.stringify(html) +
    ';\n' +
    schema +
    '\n' +
    middleware +
    '\n' +
    models +
    '\n' +
    fs.readFileSync(path.join(cloudRoot, 'src', 'routes', 'worker.mjs'), 'utf8'),
)
