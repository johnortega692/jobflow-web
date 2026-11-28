/** @type {import("./types").HelpPage} */
export const submittalPaint = {
  id: "submittal-paint",
  title: "How revisions work",
  summary:
    "Added colors or a color switch after the first package was issued: use Create next revision (same submittal number).",
  sections: [
    {
      heading: "Revise",
      items: [
        {
          id: "create-next-revision",
          term: "Create next revision",
          text: "Shows after it is issued. It copies the list — change the color on the existing row.",
        },
        {
          id: "add-row",
          term: "Add row",
          text: "For new colors. Do not import the whole schedule again, or labels will duplicate.",
        },
        {
          id: "download-pdf",
          term: "Download PDF",
          text: "On the revision this is a new file for the GC: the full updated list, Revision number, and your revision note.",
        },
      ],
    },
    {
      heading: "New",
      items: [
        {
          id: "new",
          term: "New",
          text: "New submittal package, Import request, Start revision from…, Issue submittal, or Create next revision.",
        },
        {
          id: "new-submittal-package",
          term: "New submittal package",
          text: "Starts the next number as Rev 0, still a draft. It does not issue the current package.",
        },
        {
          id: "import-request",
          term: "Import request",
          text: "Copies lines from a saved brush-out request into this submittal.",
        },
        {
          id: "start-revision-from",
          term: "Start revision from…",
          text: "Starts a revision from a package already in History.",
        },
        {
          id: "issue-submittal",
          term: "Issue submittal",
          text: "Shows while this one is still a draft. Issuing locks it.",
        },
      ],
    },
    {
      heading: "Order",
      items: [
        {
          id: "order",
          term: "Order",
          text: "Lets you check which colors to request — on a revision, new and switched colors are selected; use All if you need every color again.",
        },
        {
          id: "order-brushouts",
          term: "Order Brushouts",
          text: "Emails the vendor for the selected colors and sets the job paint vendor. On a revision, new and switched colors start selected.",
        },
        {
          id: "order-samples",
          term: "Order samples",
          text: "Emails a sample order for the colors on this submittal.",
        },
        {
          id: "attic-stock",
          term: "Attic stock",
          text: "Orders attic stock paint for this job.",
        },
      ],
    },
  ],
  callout: {
    label: "PDF",
    text: "Lines are marked NEW, REVISED, Removed, or No Change against the previous issued package. It does not replace the first PDF they already received.",
  },
};
