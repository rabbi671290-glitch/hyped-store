const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

/**
 * Base URL of the store's server function. All API paths from the original
 * Express server are served through this single function, keeping the same
 * route shape: /api/bootstrap -> <fn>/bootstrap, etc.
 */
function apiBase(): string {
  return `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/store-api`
}

export function apiUrl(path: string): string {
  return `${apiBase()}${path.replace(/^\/api/, '')}`
}

export function publicHeaders(): Record<string, string> {
  return { Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(apiUrl(path), {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: {
        ...publicHeaders(),
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0)
  }

  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null) || `Request failed (${res.status})`
    throw new ApiError(message, res.status)
  }

  return data as T
}
