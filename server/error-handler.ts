import { consola } from 'consola'
import type { HTTPError } from 'nitro'
import * as v from 'valibot'

/** What a route adds to an error it throws. */
const ErrorDetails = v.object({ code: v.string(), param: v.nullable(v.string()) })

/** Answer every error in the same shape. A fault of the server is logged and not described. */
export default function answerError(error: HTTPError): Response {
  if (error.unhandled) {
    consola.error(error)
  }
  const message = error.unhandled ? 'Something broke here' : error.message

  const details = v.safeParse(ErrorDetails, error.data)
  const { code, param } = details.success
    ? details.output
    : { code: error.status === 404 ? 'not_found' : 'server_error', param: null }

  return Response.json({ error: { code, param, message } }, { status: error.status })
}
