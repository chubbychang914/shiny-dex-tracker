import { GRAPHQL_ENDPOINT } from './config.js'

/** POST a GraphQL query to PokeAPI and return `data`. Throws on HTTP or GraphQL errors. */
export const gql = async (query, label = 'query') => {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  })
  if (!res.ok) {
    throw new Error(`[gql] ${label} failed: HTTP ${res.status}`)
  }
  const body = await res.json()
  if (body.errors?.length) {
    throw new Error(`[gql] ${label} failed: ${JSON.stringify(body.errors)}`)
  }
  return body.data
}
