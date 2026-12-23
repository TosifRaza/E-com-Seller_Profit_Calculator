const fs = require('fs'),
  esbuild = require('esbuild')
const js = esbuild.buildSync({
  entryPoints: ['web.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
  target: 'es2020',
}).outputFiles[0].text
const html = fs
  .readFileSync('template.html', 'utf8')
  .replace('/*BUNDLE*/', () => js.replace(/<\/script/gi, '<\\/script'))
fs.writeFileSync('SellerProfit_Quick_Check.html', html)
const licenses = ['decimal.js/LICENCE.md', 'zod/LICENSE']
  .map((x) => x + '\n' + fs.readFileSync('node_modules/' + x, 'utf8'))
  .join('\n')
fs.appendFileSync(
  'SellerProfit_Quick_Check.html',
  '\n<!--\n' + licenses.replaceAll('--', '—') + '\n-->',
)
