# Security Policy

## Scope

TheStudentRepo is a curated markdown list rendered as a static website
(no backend, no database, no user accounts). Realistic security concerns:

- **Malicious or phishing links** submitted through PRs/issues
- **Compromised dependencies or CI** in the build pipeline
- **XSS/content injection** in the static site rendering

## Reporting a Vulnerability

**Please use GitHub private vulnerability reporting:**

https://github.com/ATSDopi/TheStudentRepo/security/advisories/new

This keeps the report private until a fix is available. You can expect:

| Step | Timeline |
|---|---|
| Acknowledgement | within 72 hours |
| Initial assessment | within 7 days |
| Fix or mitigation for valid reports | as fast as the content nature allows — usually days, since the site is static |

Alternatively, for non-sensitive reports (a suspicious link that is already
public in a PR), a regular issue is fine.

## What happens after a report

- Valid malicious-link reports: the link is removed and the submitting account
  is reported to GitHub
- CI/dependency issues: patched and the advisory is published once resolved
- We credit reporters in the published advisory unless they prefer otherwise

## Out of scope

- Offers that have expired or changed terms — use the *Expired offer* issue
  template instead
- Vulnerabilities in third-party services we link to — report those to the
  service directly
