import { defineHandler, HTTPError } from 'nitro'

/** Answer an unknown address of the API with JSON, not with the page. */
export default defineHandler(() => {
  throw new HTTPError({ status: 404, message: 'There is nothing at this address' })
})
