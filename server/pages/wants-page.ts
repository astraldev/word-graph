import type { H3Event } from 'nitro/h3'

/** Whether the caller is a browser that opens a page. Others get JSON. */
export function wantsPage(event: H3Event): boolean {
  return event.req.headers.get('accept')?.includes('text/html') ?? false
}
