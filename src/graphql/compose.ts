import * as blog from './blog.ts'
import * as collection from './collection.ts'
import * as customer from './customer.ts'
import * as product from './product.ts'
import * as agent from './agent.ts'
import * as page from './page.ts'
import * as menu from './menu.ts'
import * as policy from './policy.ts'
import * as utils from './utils.ts'

const fragments = new Map<string, string>()
for (const group of [blog, collection, customer, product, agent, page, menu, policy, utils]) {
  for (const source of Object.values(group)) {
    const name = source.match(/^\s*#graphql\s+fragment\s+(\w+)\b/)?.[1]
    if (name) fragments.set(name, source)
  }
}

// Also respect local fragment definitions in the operation itself.
export function compose(source: string) {
  const parts = [source]
  const defined = new Set(Array.from(source.matchAll(/\bfragment\s+(\w+)/g), m => m[1]))
  for (const part of parts) {
    for (const [, name] of part.matchAll(/\.\.\.\s*(\w+)/g)) {
      if (name === 'on' || defined.has(name)) continue
      const fragment = fragments.get(name)
      if (!fragment) throw Error('Unknown GraphQL fragment ' + name)
      parts.push(fragment)
      defined.add(name)
    }
  }
  return parts.join('\n')
}
