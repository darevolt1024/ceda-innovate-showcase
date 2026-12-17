/**
 * When the page is printed, show only the element marked `.print-area`
 * (the receipt, or the hand-off summary) and hide the site header, footer and buttons.
 */
export function PrintStyles() {
  return (
    <style>{`
      @media print {
        body * { visibility: hidden; }
        .print-area, .print-area * { visibility: visible; }
        .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 16px; }
      }
    `}</style>
  );
}
