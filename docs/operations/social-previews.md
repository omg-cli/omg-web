# Social sharing preview

Publish each replacement at a new URL so sharing services can fetch it. An existing unfurl can retain the previous image until its service refreshes it.

## Capture a replacement

Run the existing site locally, then capture the actual homepage:

```sh
npm run dev:e2e --prefix site
```

In another terminal, use a new filename for each published replacement:

```sh
npm run social:capture --prefix site -- --url http://127.0.0.1:4173 --output static/og/omg-social-YYYYMMDD.png
```

Update `SOCIAL_CARD.path` and the alt description. Inspect the image at full and thumbnail sizes. The [social preview tests](../../site/src/lib/public-seo.test.ts) check the PNG dimensions and rendered metadata.

After deployment, check the normal homepage URL's `og:image` and `twitter:image`, fetch the image anonymously and verify PNG content type, dimensions and bytes. Check a docs page's JSON-LD too. If cached HTML still advertises the previous filename, purge only the affected public page URLs and recheck them. A new Worker health version alone does not establish fresh page metadata.

## November 13 capture provenance

Captured on 2026-11-13 from `https://getomg.dev/`, the approved neutral OMG site at code commit `db72841` / production version `70519cc5-85b3-4415-ae28-8191279ecfc1`. Source elements are the existing header, headline, introduction and real source-shaped Arch example. Logo and fonts are the project's existing self-hosted assets. This is a browser screenshot, with no generated illustration or new product claims.
