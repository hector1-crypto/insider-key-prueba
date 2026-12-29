# INSIDER KEY (trial)

Clinic platform with two sides: the team, where each role sees and changes what belongs to it, and the patient, who follows their own Longevity Journey. English first, Spanish one tap away.

**Open it:** https://hector1-crypto.github.io/insider-key-prueba/

Everybody signs in with their user and password, on any device. Each account has its own encrypted package in `site/vault/`: it holds only what that account may see and opens only with that user and password, inside the browser.

- GitHub Pages cannot receive data, so what a person changes stays, encrypted, in the browser where it was made. Nobody else sees it.
- Accounts and passwords come from the clinic's private list and cannot be changed from the page.
- This is a trial. The final version needs a server that decides who reads what (the plan is Odoo).

## Run it

Needs Node 24 or later; there is nothing to install.

```bash
npm run demo
```

It creates a database with invented people, writes their users to `private/demo-accounts.txt` and prints the address to open.

```bash
npm test
```

## Real information

The readable database, the accounts and the passwords live only in `private/`, which git ignores. They never belong in this repository.

```bash
node scripts/export-vaults.mjs
```

It makes the encrypted packages in `private/vault/` and stops if any of them differs from what the server would answer or holds something extra. Then `node scripts/build-pages.mjs --vaults` builds the page and stops if any real name, user, email or phone can be read in it.

## Folders

- `server/`: accounts, permissions, records, files and alerts
- `public/`: screens for the patient and the team
- `demo/`: what lets the server run inside the browser
- `scripts/`: private import, encrypted packages, page build and invented people for the tests
- `tests/`: automatic tests
