import { describe, expect, it } from 'vitest'
import { canAccess, firstAllowedPath } from '../roles'

describe('canAccess', () => {
  it('gives admins everything', () => {
    for (const p of ['/dashboard', '/users', '/models', '/settings', '/history']) expect(canAccess('Admin', p)).toBe(true)
  })
  it('keeps moderators out of users and models', () => {
    expect(canAccess('Moderator', '/users')).toBe(false)
    expect(canAccess('Moderator', '/models')).toBe(false)
    expect(canAccess('Moderator', '/alerts')).toBe(true)
  })
  it('limits users to dashboard, analyze and history', () => {
    expect(canAccess('User', '/analyze')).toBe(true)
    expect(canAccess('User', '/history')).toBe(true)
    expect(canAccess('User', '/comments')).toBe(false)
    expect(canAccess('User', '/settings')).toBe(false)
  })
  it('denies unknown roles', () => {
    expect(canAccess(undefined, '/dashboard')).toBe(false)
  })
  it('has a safe landing page', () => {
    expect(firstAllowedPath('User')).toBe('/dashboard')
  })
})
