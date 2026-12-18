import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { buildClientSchema, parse, validate } from 'graphql'
import { expect, it } from 'vitest'
import { compose } from '@/graphql/compose'

const require = createRequire(import.meta.url)
const storefront = buildClientSchema(require('@shopify/hydrogen/storefront.schema.json'))
const customer = buildClientSchema(require('@shopify/hydrogen/customer-account.schema.json'))
const operations: { file: string, name: string, source: string }[] = []

for (const file of globSync(['src/**/*.{ts,tsx}', 'plugins/*.ts'])) {
  if (file.endsWith('.test.ts')) continue
  const code = readFileSync(file, 'utf8')
  for (const [, source] of code.matchAll(/\x60(\s*#graphql\b[^\x60]+)\x60/g)) {
    const name = source.match(/\b(?:query|mutation)\s+(\w+)/)?.[1]
    if (name) operations.push({ file, name, source })
  }
}

if (!operations.length) throw new Error('No GraphQL operations found')

it.each(operations)('$file · $name', ({ file, source }) => {
  const schema = file === join('src', 'graphql', 'customer.ts') ? customer : storefront
  const errors = validate(schema, parse(compose(source)))
  expect(errors.map(error => error.message)).toEqual([])
})
