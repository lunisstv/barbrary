# Contributing

Thank you for helping to fill the bar. You don't need to write code.

## Request an ingredient

1. Search the [website](https://lunisstv.github.io/barbrary/) first, in case it is already there.
2. Fill in the [request form](https://github.com/lunisstv/barbrary/issues/new?template=ingredient.yml). Only the name is required.

An admin checks the request. Once approved, it goes live within a few minutes.

## Fix a wrong value

1. Open the ingredient on the [website](https://lunisstv.github.io/barbrary/) and select "Correct it on GitHub". You can also open the [correction form](https://github.com/lunisstv/barbrary/issues/new?template=correction.yml) directly.
2. Fill in only what is wrong, and add a link that confirms it. Empty fields stay as they are, and a single `-` removes a value.

An admin checks the correction, just like a request.

You can also change it yourself:

1. Open [`data/ingredients.json`](data/ingredients.json) and select the pencil. Each ingredient is one line.
2. Change the value and propose the change as a pull request.

Automatic checks tell you if the format is wrong. Keep the `id` as it is, because apps store it.

## What makes a good entry

- **Name:** as printed on the label. Put short names and other spellings in "Other names".
- **Kind:** a specific bottle is a product. "Gin" or "Herbal Liqueur" is a generic type, with typical values.
- **Belongs to:** the closest generic type in the catalogue.
- **Strength:** from the label or the producer. If it differs by country, say so in the note.
- **Source:** a page that confirms the values, ideally from the producer.
- **Description:** one or two neutral sentences in your own words. Don't copy text from shops or producers.
- **Not sure?** Leave the field empty. Don't guess.

## Change the code

You need Node 24 or newer.

```bash
npm install
```

```bash
npm run dev
```

Before you open a pull request, run `npm test` and `npm run build`.

| Path | Purpose |
|---|---|
| `data/ingredients.json` | All ingredients |
| `site/` | Website, built with Vue |
| `src/search.js` | Search and random functions, also offered to other apps |
| `site/bottles.ts` | The bottle drawings |
| `src/build.ts` | Writes the API files |
| `src/pages.ts` | Writes one HTML page per ingredient |
| `src/approve.ts` | Adds or changes an entry from an approved request |
| `.github/` | Request and correction forms, approval and publishing |

### Draw a bottle

A new ingredient gets the bottle of its type by itself: every gin the gin bottle, every vodka the vodka bottle, filled with its `color`. Only well-known bottles have their own drawing.

To add one, put it into `FAMOUS` in `site/bottles.ts` under the ingredient's `id`. The outline is a short list of widths and heights. Draw it yourself, and leave out logos and brand lettering.

Open an issue before starting on something big. Keep pull requests small, and don't add dependencies without discussing it first.

By contributing, you agree that your work is published under the [MIT License](LICENSE).

## For admins

- **Approve a request or correction:** edit the issue if something is wrong, then set the `approved` label. The entry is added or changed, the site is published and the issue is closed with a comment that shows the result. If a value is invalid, a comment says what to fix.
- **Reject a request:** say why, then close the issue.
- **Remove an entry:** delete its line in `data/ingredients.json` on GitHub.
