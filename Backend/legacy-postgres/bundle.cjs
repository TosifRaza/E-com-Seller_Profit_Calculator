const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const projectRoot = path.resolve(__dirname, '../..')
const frontendRoot = path.join(projectRoot, 'Frontend')
const quickCheckRoot = path.join(frontendRoot, 'quick-check')
const cloudRoot = path.join(projectRoot, 'Backend', 'cloud')
const dependencyRoot = [cloudRoot, __dirname]
  .map((packageRoot) => path.join(packageRoot, 'node_modules'))
  .find(fs.existsSync)
if (!dependencyRoot) throw new Error('Install backend dependencies before building Quick Check.')
const buildRequire = createRequire(path.join(path.dirname(dependencyRoot), 'package.json'))
const esbuild = buildRequire('esbuild')
const output = path.join(frontendRoot, 'offline', 'SellerProfit_Quick_Check.html')

const js = esbuild.buildSync({
  entryPoints: [path.join(quickCheckRoot, 'web.js')],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
  target: 'es2020',
  nodePaths: [dependencyRoot],
}).outputFiles[0].text

const html = fs
  .readFileSync(path.join(quickCheckRoot, 'template.html'), 'utf8')
  .replace('/*BUNDLE*/', () => js.replace(/<\/script/gi, '<\\/script'))
fs.writeFileSync(output, html)

const licenses = ['decimal.js/LICENCE.md', 'zod/LICENSE']
  .map((file) => file + '\n' + fs.readFileSync(path.join(dependencyRoot, file), 'utf8'))
  .join('\n')
fs.appendFileSync(output, '\n<!--\n' + licenses.replaceAll('--', 'â€”') + '\n-->')
