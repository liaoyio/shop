import { createTranslator, type Messages } from 'use-intl/core'

export type Translate = (key: string, values?: any) => string

const messages = import.meta.glob<Messages>('./locales/*.json', {
  eager: true, import: 'default',
})

export function translator(locale: string): Translate {
  const [language] = locale.split('-')
  const translate = createTranslator({
    locale,
    messages: messages[`./locales/${language}.json`] ?? messages['./locales/en.json'],
    timeZone: 'UTC',
    getMessageFallback: ({ key }) => key
  })
  return (key, values) => translate(key, typeof values === 'number' ? { count: values } : values)
}
