const LT = new RegExp("<", "g");
const LS = new RegExp("\\u2028", "g");
const PS = new RegExp("\\u2029", "g");

/**
 * Renders structured data. `<` is escaped so text inside the data (such as a job description
 * containing "</script>") can never close the tag early.
 */
export function JsonLd({ data }: { data: object | null | undefined }) {
  if (!data) return null;
  const json = JSON.stringify(data).replace(LT, "\\u003c").replace(LS, "\\u2028").replace(PS, "\\u2029");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
