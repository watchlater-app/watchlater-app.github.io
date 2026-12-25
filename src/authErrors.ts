/** Turns what Supabase reports into a sentence that says what to do next. */
export function explain(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case 'invalid_credentials': return 'Email or password is wrong.'
    case 'user_already_exists':
    case 'email_exists': return 'That email already has an account. Log in instead.'
    case 'same_password': return 'That is already your password.'
    case 'weak_password': return 'That password is too easy to guess. Try a longer one.'
    case 'email_address_invalid':
    case 'validation_failed': return "That email address doesn't look right."
    case 'email_not_confirmed': return 'Open the link in the email we sent you first, then log in.'
    case 'otp_expired': return 'That code is wrong or too old. Check it, or ask for a new one.'
    case 'over_request_rate_limit': return 'Too many tries. Wait a minute, then try again.'
    case 'signup_disabled':
    case 'email_address_not_authorized':
    case 'over_email_send_rate_limit': return "New accounts can't be made right now. Try again later."
  }
  if (!error.status) return "Can't reach WatchLater. Check your internet, then try again."
  return "Something went wrong on our side. Try again in a minute."
}
