import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
execFileSync(process.execPath, ['ui/build.cjs'], { stdio: 'inherit' })
const html = fs
  .readFileSync('SellerProfit_Dashboard.html', 'utf8')
  .replace('<script>', '<script>window.__SELLER_CLOUD__=true;')
const schema = fs.readFileSync('ui/defaults.js', 'utf8').replaceAll('export const', 'const')
fs.rmSync('dist', { recursive: true, force: true })
fs.mkdirSync('dist/server', { recursive: true })
fs.mkdirSync('dist/.openai', { recursive: true })
fs.cpSync('drizzle', 'dist/drizzle', { recursive: true })
if (fs.existsSync('.openai/hosting.json'))
  fs.copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json')
fs.writeFileSync(
  'dist/server/index.js',
  'const html=' +
    JSON.stringify(html) +
    ';\n' +
    schema +
    '\n' +
    fs.readFileSync('worker.mjs', 'utf8'),
)
