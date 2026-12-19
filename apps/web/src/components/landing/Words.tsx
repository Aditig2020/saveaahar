import { Fragment, type CSSProperties } from "react";

/**
 * Splits a line of copy into word spans so headings can rise word by word and a statement can light up as you
 * scroll. The words keep their single spaces, so the element's text (and its accessible name) is unchanged.
 */
export function Words({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="w" style={{ "--i": i } as CSSProperties}>
            <span className="wi">{w}</span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}
