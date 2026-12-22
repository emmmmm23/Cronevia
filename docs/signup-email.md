# Cronevia signup verification

Supabase Auth emails a one-time code for each signup. The email must not contain a confirmation link: a link would confirm an account whose password was chosen by whoever signed up first. Deploying the frontend or applying database migrations leaves hosted Auth settings unchanged.

## Hosted project checklist

1. Check the project against the frontend's Supabase URL. In **Authentication → URL Configuration**, set the Site URL to the production HTTPS origin. Allow the exact signup redirect (for example, `https://cronevia.vercel.app/home`). Preserve the existing journal invitation and password reset redirects. Avoid wildcard domains.
2. In **Authentication → Email Templates → Confirm signup**, save the previous subject and body for rollback. Set the subject to **Your Cronevia verification code** and paste the full [confirmation HTML](../supabase/templates/confirmation.html). Keep `{{ .Token }}` and never add `{{ .ConfirmationURL }}`. Leave the password reset and magic link templates unchanged.
3. Under **Authentication**, enable email/password signup and **Confirm email**. Check the email OTP length (six digits locally), expiry and resend limits. These settings also affect other email flows. Test any changes in staging first.

## Production SMTP checklist

- Use a transactional mail provider with a verified sender domain. Publish its SPF and DKIM records and check DMARC alignment. Supabase's default mail service restricts recipients and volume.
- In **Authentication → SMTP Settings**, enable custom SMTP and enter the provider's TLS-enabled host, port and dedicated credentials. Set the sender name to **Cronevia** and use the verified sender address. Keep credentials out of git, browser variables and logs.
- Disable link tracking and URL rewriting for authentication emails. Check Supabase Auth rate limits, provider quotas and bounce suppression before opening registration.
- Test with a controlled mailbox outside the project team. Verify the code. Check resend after the cooldown, rejection of a reused code and the invitation redirect. If delivery fails, compare Auth logs with provider events by timestamp. Redact addresses, codes and URLs before sharing diagnostics.

## Local check

Restart the local Supabase stack from the repository root after changing [config.toml](../supabase/config.toml) or the template. Point the development frontend at the local API and use its local publishable or anon key. Sign up at `http://localhost:5173` and inspect the captured message at [the local inbox](http://localhost:54324). Local capture does not test external delivery.

See Supabase's [email template reference](https://supabase.com/docs/guides/auth/auth-email-templates) and [custom SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).
