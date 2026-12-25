# Input sanitization audit (#136)

Shared helpers live in `lib/validation.ts`:

- `stripControlChars` / `sanitizeText`: remove ASCII/Unicode control characters
  and cap field length.
- `isValidStellarAddress` / `normalizeStellarAddress`: enforce the Stellar
  ed25519 public key format (`G` + 55 base32 characters).
- `sanitizeDecimalInput` / `sanitizeIntegerInput`: reject non-numeric
  characters as they are typed and limit fractional precision.
- `parsePositiveAmount` / `parseIntegerInRange`: re-validate values on submit.

## Form input inventory

| Location                         | Field                                          | Rule                                                                                                 |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `components/CreateGrantForm.tsx` | Institution select                             | Control characters stripped; checked as a Stellar public key before submit.                          |
| `components/CreateGrantForm.tsx` | Student beneficiary address                    | Control characters stripped, capped at 56 chars; must be a valid Stellar public key before submit.   |
| `components/CreateGrantForm.tsx` | Amount per term                                | Digits and one decimal point only, capped to token decimals; positive amount required before submit. |
| `components/CreateGrantForm.tsx` | Number of terms                                | Digits only; integer from 1 to 12 required before submit.                                            |
| `components/SearchInput.tsx`     | Search boxes (grants, portfolio, institutions) | Control characters stripped and capped at 128 chars.                                                 |
| `components/GrantsList.tsx`      | Sponsor / institution filter inputs            | Control characters stripped and capped at 56 chars.                                                  |
| `components/GrantsList.tsx`      | Status / sort selects                          | Values come from fixed option lists.                                                                 |
| `app/grants/[id]/page.tsx`       | Grant id route parameter                       | Control characters stripped before integer validation.                                               |

All values sent to the backend through `lib/api.ts` are trimmed and encoded
with `URLSearchParams`. Contract calls receive validated, normalized values
from `CreateGrantForm` and use numeric grant/term ids from indexed data.
