const fs = require('node:fs'),
  esbuild = require('esbuild')
const content = (f) => fs.readFileSync(f, 'utf8')
const script = esbuild.buildSync({
  entryPoints: ['ui/App.jsx'],
  bundle: true,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  write: false,
  target: 'es2020',
  legalComments: 'inline',
}).outputFiles[0].text
const font = fs
  .readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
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
  .map((f) => f + '\n' + content('node_modules/' + f))
  .join('\n')
const html = `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"><title>SellerProfit · Pricing dashboard</title><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900;font-display:swap}${content('ui/style.css')}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>\n<!--${notices.replaceAll('--', '—')}-->`
fs.writeFileSync('SellerProfit_Dashboard.html', html)
