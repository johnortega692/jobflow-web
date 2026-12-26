/** @type {import("./types").HelpPage} */
export const packagePage = {
  id: "package",
  title: "How Packet works",
  summary:
    "Build the product-data packet the GC reviews: the cover, one section per product, and the sheets behind them. Use it when the paint or wallcovering list is ready to send.",
  sections: [
    {
      heading: "Start",
      items: [
        {
          id: "packet-type",
          term: "Packet type",
          text: "Sets the cover preset. If Cover purpose is still the preset, it changes to match. Custom lets you type Cover title.",
        },
        {
          id: "cover-purpose",
          term: "Cover purpose",
          text: "The purpose sentence printed on the cover. A preset fills this in until you edit it.",
        },
        {
          id: "reset-to-default",
          term: "Reset to default",
          text: "Shows after Cover purpose no longer matches the preset. Puts the preset sentence back.",
        },
        {
          id: "package-number",
          term: "Packet #",
          text: "The packet number on the cover and in the submittal log. You can set it from 1 to 99.",
        },
        {
          id: "new-package",
          term: "+ New packet",
          text: "Saves this packet in History and starts the next number. The next Packet PDF gets its own submittal log row.",
        },
        {
          id: "contract",
          term: "Contract",
          text: "Shows when the job has more than one contract. Switches the job name and number printed on this packet.",
        },
      ],
    },
    {
      heading: "Sections",
      items: [
        {
          id: "import",
          term: "Import",
          text: "Opens From Paint schedule and From Wallcovering.",
        },
        {
          id: "from-paint-schedule",
          term: "From Paint schedule",
          text: "Adds each paint-submittal product as a section. If sections exist, you place each one. Sets the contract to Paint when that switch is on.",
        },
        {
          id: "from-wallcovering",
          term: "From Wallcovering",
          text: "Adds each wallcovering product as a section. Needs saved wallcovering lines. Sets the contract to Wallcovering when that switch is on.",
        },
        {
          id: "add-section",
          term: "Add section",
          text: "Opens a blank section. It starts with the last spec section you used. Library lists saved products so you can view a sheet and select that product.",
        },
        {
          id: "got-wallcovering",
          term: "Got Wallcovering",
          text: "Adds a Zinsser 1-2-3 primer section under 09 91 23, described as Primer for wallcovering walls, with matching TDS and SDS. The button then reads Wallcovering added. Click it again to remove that section only. Save to keep the change.",
        },
        {
          id: "clear-all",
          term: "Clear all",
          text: "Asks, then removes every section from this packet. Save to keep the empty packet.",
        },
        {
          id: "self-priming",
          term: "Self-priming",
          text: "Shows on a paint packet. Marks this section self-priming in its notes.",
        },
      ],
    },
    {
      heading: "Packet",
      items: [
        {
          id: "cover-page",
          term: "Cover page",
          text: "Includes the cover in the Packet PDF.",
        },
        {
          id: "generate-table-of-contents",
          term: "Generate table of contents",
          text: "Adds a table of contents to the Packet PDF.",
        },
        {
          id: "section-dividers",
          term: "Section dividers",
          text: "Adds a divider for each spec section and each product in the Packet PDF.",
        },
        {
          id: "add-banner-to-product-data",
          term: "Add banner to product data",
          text: "Stamps a banner on each product-data sheet in the Packet PDF.",
        },
        {
          id: "end-page",
          term: "End page",
          text: "Adds the closing page to the Packet PDF.",
        },
        {
          id: "packet-pdf",
          term: "Packet PDF",
          text: "Downloads the packet and saves it. Adds a submittal log row the first time. Asks first if sheets or primers are missing.",
        },
      ],
    },
    {
      heading: "Finish",
      items: [
        {
          id: "save",
          term: "Save",
          text: "Saves this packet. The first save of a paint packet with sections stores the schedule from the Paint tab.",
        },
        {
          id: "history",
          term: "History",
          text: "Opens saved packets. Opening another one saves this packet first. Removing one leaves its submittal log row.",
        },
        {
          id: "refresh-schedule-from-paint-tab",
          term: "Refresh schedule from Paint tab",
          text: "Shows after a paint packet has a saved schedule. Replaces that schedule with the current paint items and primers, then saves.",
        },
        {
          id: "edit",
          term: "Edit",
          text: "Opens this section so you can change the product, spec section, and attachments.",
        },
        {
          id: "remove",
          term: "Remove",
          text: "Asks, then removes this section. Save to keep it gone.",
        },
        {
          id: "drag-to-reorder",
          term: "Drag to reorder",
          text: "Drag a section to change its order. It only moves among sections in the same spec section.",
        },
      ],
    },
  ],
  callout: {
    label: "Heads up",
    text: "Refresh schedule from Paint tab replaces the saved schedule and saves. This page does not keep the old schedule.",
  },
};
