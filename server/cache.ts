import type { H3Event } from 'nitro/h3'

/** Let browsers and a CDN reuse an answer for a day. Answers only change when words are added. */
export function allowReuse(event: H3Event): void {
  event.res.headers.set('cache-control', 'public, max-age=86400')
}
