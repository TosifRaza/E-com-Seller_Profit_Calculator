const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const frontendRoot = path.resolve(__dirname, '..')
const projectRoot = path.resolve(frontendRoot, '..')
const cloudRoot = path.join(projectRoot, 'Backend', 'cloud')
const legacyRoot = path.join(projectRoot, 'Backend', 'legacy-postgres')
const dependencyRoot = [cloudRoot, legacyRoot]
  .map((packageRoot) => path.join(packageRoot, 'node_modules'))
  .find(fs.existsSync)
if (!dependencyRoot) throw new Error('Install backend dependencies before building the frontend.')
const buildRequire = createRequire(path.join(path.dirname(dependencyRoot), 'package.json'))
const esbuild = buildRequire('esbuild')
const content = (file) => fs.readFileSync(path.join(frontendRoot, file), 'utf8')

const script = esbuild.buildSync({
  entryPoints: [path.join(frontendRoot, 'src', 'components', 'App.jsx')],
  bundle: true,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  write: false,
  target: 'es2020',
  legalComments: 'inline',
  nodePaths: [dependencyRoot],
}).outputFiles[0].text

const font = fs
  .readFileSync(
    path.join(
      dependencyRoot,
      '@fontsource-variable',
      'inter',
      'files',
      'inter-latin-wght-normal.woff2',
    ),
  )
  .toString('base64')

const notices = [
  'csv-parse/LICENSE',
  'react/LICENSE',
  'react-dom/LICENSE',
  'scheduler/LICENSE',
  'lucide-react/LICENSE',
  'decimal.js/LICENCE.md',
  'zod/LICENSE',
  '@fontsource-variable/inter/LICENSE',
]
  .map((file) => file + '\n' + fs.readFileSync(path.join(dependencyRoot, file), 'utf8'))
  .join('\n')

const html = `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"><title>SellerProfit · Pricing dashboard</title><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900;font-display:swap}${content('src/styles/style.css')}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>\n<!--${notices.replaceAll('--', '—')}-->`

const output = path.join(frontendRoot, 'offline', 'SellerProfit_Dashboard.html')
fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, html)
