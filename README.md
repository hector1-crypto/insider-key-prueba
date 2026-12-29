# INSIDER KEY (trial)

Clinic platform with two sides: the team, where each role sees and changes what belongs to it, and the patient, who follows their own Longevity Journey. English first, Spanish one tap away.

**Open it:** https://hector1-crypto.github.io/insider-key-prueba/

The page has no patients and no accounts inside. The first time on each device it asks for the clinic's encrypted file and its key; the file is read in the browser, stays there and is not uploaded. After that, everybody signs in with their user and password.

- Each browser keeps its own copy. To carry changes to another device, use "Save clinic file" on the sign-in page and open that file there.
- The file holds the whole clinic, so it is only for the team. Do not give it to patients.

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

Real patients, accounts and files live only in `private/`, which git ignores. They never belong in this repository.

```bash
node scripts/export-clinic.mjs
```

It writes the encrypted clinic file and its key in `private/`. Then `node scripts/build-pages.mjs` builds the page and stops if any real name, user, email or phone appears in it.

## Folders

- `server/`: accounts, permissions, records, files and alerts
- `public/`: screens for the patient and the team
- `demo/`: what lets the server run inside the browser
- `scripts/`: private import, clinic file, page build and invented people for the tests
- `tests/`: automatic tests
