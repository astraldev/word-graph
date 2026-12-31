import { consola } from 'consola'
import type { HTTPError } from 'nitro'
import type { H3Event } from 'nitro/h3'
import * as v from 'valibot'

import { wantsPage } from '#server/pages/wants-page.ts'
import { renderErrorPage } from '#server/pages/words/words.ts'

/** What a route adds to an error it throws. */
const ErrorDetails = v.object({ code: v.string(), param: v.nullable(v.string()) })

/** Answer every error in the same shape, or as a page. A fault of the server is logged and not described. */
export default function answerError(
  error: HTTPError,
  event: H3Event,
): Response | Promise<Response> {
  if (error.unhandled) {
    consola.error(error)
  }
  const message = error.unhandled ? 'Something broke here' : error.message
  if (wantsPage(event)) {
    return renderErrorPage(event, { status: error.status, message })
  }

  const details = v.safeParse(ErrorDetails, error.data)
  const { code, param } = details.success
    ? details.output
    : { code: error.status === 404 ? 'not_found' : 'server_error', param: null }

  return Response.json(
    { error: { code, param, message } },
    { status: error.status, headers: { vary: 'accept' } },
  )
}
