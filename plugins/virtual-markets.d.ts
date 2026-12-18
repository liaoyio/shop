declare module 'virtual:markets' {
  const config: Awaited<ReturnType<typeof import('./markets').loadMarkets>>
  export default config
}
