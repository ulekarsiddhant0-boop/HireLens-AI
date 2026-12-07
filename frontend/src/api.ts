import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'

export type Scope = 'live' | 'demo'
export type Provider = 'mock' | 'gemini'
export type Config = { demo_enabled: boolean; gemini_available: boolean; gemini_model: string }

const base = import.meta.env.VITE_API_BASE || '/api'
const credentialKey = 'hirelens-access'
const visitorKey = 'hirelens-visitor'

export function credential() {
  return sessionStorage.getItem(credentialKey) || ''
}

export function saveCredential(value: string) {
  if (value.trim()) sessionStorage.setItem(credentialKey, value.trim())
  else sessionStorage.removeItem(credentialKey)
}

function visitor() {
  const existing = localStorage.getItem(visitorKey)
  if (existing) return existing
  const value = crypto.randomUUID()
  localStorage.setItem(visitorKey, value)
  return value
}

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

async function request(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set('X-HireLens-Visitor', visitor())
  const token = credential()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(180_000),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail = body?.detail ?? body?.error?.message ?? body?.message
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail
              .map((entry: { msg?: string }) => entry.msg)
              .filter(Boolean)
              .join(' · ')
          : `Request failed (${response.status}).`
    throw new RequestError(message, response.status)
  }
  return response
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await request(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export async function download(path: string, filename: string) {
  const response = await request(path)
  const url = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export function useApi<T>(key: QueryKey, path: string, enabled = true) {
  return useQuery({
    queryKey: key,
    queryFn: () => api<T>(path),
    enabled,
    retry: (failures, error) =>
      !(error instanceof RequestError && error.status < 500) && failures < 1,
  })
}

export function useConfig() {
  return useApi<Config>(['config'], '/config')
}

export function useWrite<T, Input>(path: string, method = 'POST', keys: QueryKey[] = []) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: Input) => api<T>(path, method, input),
    onSuccess: () => Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}
