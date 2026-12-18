import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const environment = process.argv[2]
const { values } = parseArgs({
  args: process.argv.slice(3),
  options: { 'dry-run': { type: 'boolean' }, 'secrets-file': { type: 'string' } }
})
const config = JSON.parse(readFileSync('dist/server/wrangler.json', 'utf8'))
if (!['staging', 'production'].includes(environment) || config.vars?.ENVIRONMENT !== environment) {
  throw Error('Build the requested Worker environment before deploying')
}

// 旧页面可能在新版本发布后才请求脚本。每个 Worker 只保留上一次成功发布的公开资源。
const directory = 'dist/client/assets'
const cache = '.wrangler/release-assets'
const archive = `${cache}/${config.name}.json`
const hashed = /^[\w.-]+-[\w-]{8}\.(?:js|css|woff2|png|svg|jpg|webp|avif)$/
const current = Object.fromEntries(readdirSync(directory).filter(file => hashed.test(file))
  .map(file => [file, readFileSync(`${directory}/${file}`, 'base64')]))
if (existsSync(archive)) {
  const previous = JSON.parse(readFileSync(archive, 'utf8'))
  for (const [file, contents] of Object.entries(previous)) {
    if (hashed.test(file) && !Object.hasOwn(current, file)) {
      writeFileSync(`${directory}/${file}`, contents, { encoding: 'base64', flag: 'wx' })
    }
  }
}

const args = ['deploy']
if (values['dry-run']) args.push('--dry-run')
if (values['secrets-file']) args.push('--secrets-file', values['secrets-file'])
execFileSync('wrangler', args, { stdio: 'inherit' })
if (!values['dry-run']) {
  mkdirSync(cache, { recursive: true })
  writeFileSync(archive, JSON.stringify(current))
}
