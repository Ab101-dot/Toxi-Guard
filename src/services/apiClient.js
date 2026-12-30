import { ApiError, DEFAULT_MESSAGES, errorFromBody, errorFromException } from './errors'
import { getSessionToken } from './session'

export function getApiBaseUrl() {
  const url = import.meta.env?.VITE_API_URL || 'http://localhost:8000'
  return url.replace(/\/+$/, '')
}

function buildUrl(path, query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return `${getApiBaseUrl()}${path}${qs ? `?${qs}` : ''}`
}

function authHeaders() {
  const token = getSessionToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function readJson(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

// Runs fetch with a timeout. A caller-initiated abort is rethrown untouched so hooks can ignore it.
async function fetchWithTimeout(url, init, { signal, timeoutMs }) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onCallerAbort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', onCallerAbort, { once: true })

  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (err) {
    if (!timedOut && signal?.aborted) throw err
    throw errorFromException(timedOut ? new DOMException('Timed out', 'TimeoutError') : err)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onCallerAbort)
  }
}

export async function request(path, { method = 'GET', body, query, signal, timeoutMs = 15000 } = {}) {
  const headers = { Accept: 'application/json', ...authHeaders() }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetchWithTimeout(
    buildUrl(path, query),
    { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined },
    { signal, timeoutMs },
  )

  if (!response.ok) throw errorFromBody(response.status, await readJson(response))
  if (response.status === 204) return null
  return readJson(response)
}

export async function requestBlob(path, { query, signal } = {}) {
  const response = await fetchWithTimeout(
    buildUrl(path, query),
    { method: 'GET', headers: authHeaders() },
    { signal, timeoutMs: 60000 },
  )
  if (!response.ok) throw errorFromBody(response.status, await readJson(response))
  return response.blob()
}

// fetch has no upload progress events, so multipart uploads go through XMLHttpRequest.
export function upload(path, formData, { onProgress, timeoutMs = 60000, signal } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', buildUrl(path))
    xhr.timeout = timeoutMs
    xhr.setRequestHeader('Accept', 'application/json')
    for (const [name, value] of Object.entries(authHeaders())) xhr.setRequestHeader(name, value)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onload = () => {
      let parsed
      try {
        parsed = JSON.parse(xhr.responseText)
      } catch {
        parsed = null
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100)
        resolve(parsed)
      } else {
        reject(errorFromBody(xhr.status, parsed))
      }
    }
    xhr.onerror = () => reject(new ApiError({ code: 'NETWORK', message: DEFAULT_MESSAGES.NETWORK }))
    xhr.ontimeout = () => reject(new ApiError({ code: 'TIMEOUT', message: DEFAULT_MESSAGES.TIMEOUT }))
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'))

    if (signal?.aborted) {
      xhr.abort()
      return
    }
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(formData)
  })
}
