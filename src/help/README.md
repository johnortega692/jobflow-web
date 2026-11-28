# Help content

One file per page. The file exports an object:

```js
{
  id,       // kebab-case page id. HelpButton helpId matches this.
  title,    // panel header
  summary,  // paragraph pinned under the header
  sections: [
    {
      heading,
      items: [
        { id, term, text } // id is unique kebab-case, e.g. "create-next-revision"
      ]
    }
  ],
  callout?: { label, text } // optional, amber, after the sections
}
```

Register the export in `registry.ts`.

Rules:

- Bold term = exact UI label.
- Items max ~25 words, max 4 sections, max 6 items per section, ordered by workflow.
- Every button that has a help item gets `data-help` with the same id.
- Any change to a button label or workflow updates that page's help file in the same change.
