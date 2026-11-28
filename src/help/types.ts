export type HelpItem = {
  id: string;
  term: string;
  text: string;
};

export type HelpSection = {
  heading: string;
  items: HelpItem[];
};

export type HelpCallout = {
  label: string;
  text: string;
};

export type HelpPage = {
  id: string;
  title: string;
  summary: string;
  sections: HelpSection[];
  callout?: HelpCallout;
};
