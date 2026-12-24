# Bar Ingredient Catalogue

An open catalogue of cocktail ingredients with a public JSON API. It is a standalone platform: any bar app, website or script can use it.

- **Public site** at `/`: live search, API docs and a form to request missing ingredients
- **Admin area** at `/admin`: review requests, add, edit and delete ingredients
- **API** at `/api/v1`, described in `/openapi.json`

## Run it

Copy `.env.example` to `.env`, set `ADMIN_PASSWORD` (at least 12 characters), then:

```bash
docker compose up -d
```

The site is at <http://localhost:4000>. Data lives in the `catalog_data` volume.

Without Docker you need Node 24 or newer. There is nothing to install:

```bash
npm run dev
```

```bash
npm test
```

## Going public

Put it behind an HTTPS reverse proxy that overwrites or appends `X-Forwarded-For` and sets `X-Forwarded-Proto`, and set `TRUST_PROXY=true`. Without that setting, all visitors share one rate limit and the admin cookie is not marked secure.

## Data

`data/ingredients.json` is loaded at start. Entries added to the file later appear after a restart. Entries the database has already seen are left alone, so admin edits and deletions are kept.

Each entry has a `source_url`. Generic types carry typical values, not exact ones. Entries adapted from [bar-assistant/data](https://github.com/bar-assistant/data) are covered by `data/LICENSE-bar-assistant-data.txt`.
