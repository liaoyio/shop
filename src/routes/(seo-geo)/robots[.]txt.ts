import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers, robotsFile } from '@/server/seo-geo/discovery'

export const Route = createFileRoute('/(seo-geo)/robots.txt')({
  server: {
    handlers: documentHandlers(robotsFile)
  }
})
