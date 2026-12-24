# Barbrary

A free, open catalogue of cocktail ingredients with a JSON API. Look up "gin" and get typical values for gin, or look up a specific bottle and get its own strength, origin, colour and flavours.

It belongs to no particular app. Any bar tool, website or script can use it, without an account or key.

- **Website and docs:** <https://lunisstv.github.io/barbrary/>
- **Missing an ingredient?** [Request it](https://github.com/lunisstv/barbrary/issues/new?template=ingredient.yml)
- **Found a wrong value?** [Correct it](https://github.com/lunisstv/barbrary/issues/new?template=correction.yml)
- **Want to help?** Read the [contribution guide](CONTRIBUTING.md)

## Use the API

| File | Contents |
|---|---|
| `api/v1/ingredients.json` | Every ingredient |
| `api/v1/ingredients/{id}.json` | One ingredient |

```bash
curl https://lunisstv.github.io/barbrary/api/v1/ingredients/berliner-luft.json
```

To search, load the catalogue once and use the included search function. It puts exact names first and ignores accents:

```js
import { searchIngredients } from "https://lunisstv.github.io/barbrary/search.js";

const response = await fetch("https://lunisstv.github.io/barbrary/api/v1/ingredients.json");
const { data } = await response.json();

searchIngredients(data, "gin")[0].name; // "Gin"
```

For a random ingredient, use `randomIngredient` from the same file. Filter the list first to narrow the choice:

```js
randomIngredient(data); // anything
randomIngredient(data.filter((item) => item.kind === "product")); // any bottle
```

An entry looks like this. Unknown values are `null`, or an empty list for `aliases` and `flavors`.

```json
{
  "id": "ginstr-stuttgart-dry-gin",
  "name": "GINSTR Stuttgart Dry Gin",
  "kind": "product",
  "parent_id": "gin",
  "aliases": ["GINSTR"],
  "producer": "Stuttgart Distillers",
  "abv": 44,
  "abv_note": null,
  "sugar_g_per_l": null,
  "origin": "Germany",
  "color": "#ffffff",
  "flavors": ["Citrusy"],
  "description": "Small-batch dry gin from Stuttgart with a citrus-led botanical mix.",
  "source_url": "https://www.stuttgart-tourist.de/en/eat-and-drink/gin-region/stuttgart-dry-gin-ginstr",
  "parent_name": "Gin"
}
```

The website explains each field. There is also an [OpenAPI file](site/public/openapi.json).

Values are for reference and can differ by country. The label on the bottle is what counts.

## Run it yourself

The website is built with Vue and Vite. You need Node 24 or newer.

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the finished site to `dist`, with one HTML page per ingredient. It works on any static web host.

To publish your own copy with GitHub Pages:

1. Push it to a public GitHub repository, on the `main` branch.
2. Under Settings → Pages, set the source to **GitHub Actions**.
3. Create the labels `request` and `approved`.
4. Replace `lunisstv` in this README and in `CONTRIBUTING.md` with your account. The website adapts by itself.

## Licence

The catalogue and its code are published under the [MIT License](LICENSE). Notices for bundled third-party work are in `data/` and, on the published site, under `licenses/`.
