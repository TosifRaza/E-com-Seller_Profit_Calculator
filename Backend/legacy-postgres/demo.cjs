const { screen } = require('./dist/models/engine')
const data = JSON.parse(
  require('fs').readFileSync(process.argv[2] || 'examples/trolley.json', 'utf8'),
)
const result = screen(data)
console.log(JSON.stringify(result, null, 2))
if (result.status === 'blocked') process.exitCode = 1
