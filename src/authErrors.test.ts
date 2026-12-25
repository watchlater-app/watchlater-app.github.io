import { expect, test } from 'vitest'
import { explain } from './authErrors'

test('a wrong password does not reveal whether the email exists', () => {
  expect(explain({ code: 'invalid_credentials', status: 400 })).toBe('Email or password is wrong.')
})

test('no connection is not reported as a wrong password', () => {
  expect(explain({ status: 0 })).toContain('internet')
  expect(explain({})).toContain('internet')
})

test('an unknown server error does not blame the person', () => {
  expect(explain({ code: 'unexpected_failure', status: 500 })).toContain('our side')
})

test('a wrong or old reset code says what to do', () => {
  expect(explain({ code: 'otp_expired', status: 403 })).toContain('ask for a new one')
})
