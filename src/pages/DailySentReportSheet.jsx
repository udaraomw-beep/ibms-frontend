import { Fragment } from "react";

const CARTON_CAPACITY_CM3 = 32490;

const numbers = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 2,
});

const dates = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function text(value) {
  return String(value ?? "").trim();
}

function numericValue(value) {
  if (value == null || text(value) === "") return null;

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatNumber(value) {
  const number = numericValue(value);
  return number === null ? "—" : numbers.format(number);
}

function formatPercent(value) {
  const number = numericValue(value);
  return number === null ? "—" : `${numbers.format(number)}%`;
}

function originalHu(line) {
  // HU numbers can be 20 digits long. Keep them as text.
  return typeof line?.hu === "string" ? line.hu.trim() : "";
}

function getMixingType(carton) {
  const savedType = text(carton.mixingType);
  if (savedType) return savedType;

  const gsp = text(carton.gsp);
  const tpp = text(carton.tpp).toUpperCase();
  const shipping = text(carton.shipping).toUpperCase();

  const tppCode = { YES: "Yes", NO: "No" }[tpp];
  const shippingCode = { AIR: "A", SEA: "S" }[shipping];

  if (!gsp || !tppCode || !shippingCode) return "—";

  return `${gsp}${tppCode}${shippingCode}`;
}

function getFillCm3(carton) {
  const savedVolume = numericValue(carton.fillCm3);
  if (savedVolume !== null) return savedVolume;

  const fill = numericValue(carton.fill);
  if (fill === null) return null;

  return Math.round((CARTON_CAPACITY_CM3 * fill) / 100);
}

function prepareDailyReport(cartons) {
  const originalHus = new Set();
  let boxesMissingDetails = 0;

  const boxes = cartons.map((carton) => {
    const lines = Array.isArray(carton.lines) ? carton.lines : [];
    let missingDetails = lines.length === 0;
    let linePieces = 0;

    for (const line of lines) {
      const hu = originalHu(line);

      if (hu) {
        originalHus.add(hu);
      } else {
        missingDetails = true;
      }

      const pieces = numericValue(line?.pieces);

      if (pieces === null) {
        missingDetails = true;
      } else {
        linePieces += pieces;
      }
    }

    const cartonPieces = numericValue(carton.pieces);
    if (cartonPieces !== null && linePieces !== cartonPieces) {
      missingDetails = true;
    }

    if (missingDetails) boxesMissingDetails += 1;

    return { carton, lines, missingDetails };
  });

  return {
    boxes,
    totalHus: originalHus.size,
    boxesSent: boxes.length,
    boxesMissingDetails,
  };
}

const headings = [
  "Sent date",
  "Sent time",
  "Nested HU (box HU)",
  "HU no. (original)",
  "PO number",
  "SKU",
  "SEG",
  "Qty",
  "Box qty",
  "Mixing type",
  "Fill cm³",
  "Fill %",
  "Comments",
];

export default function DailySentReportSheet({ report }) {
  if (!report) return null;

  const { date, summary, cartons } = report;
  const sentDate = dates.format(new Date(`${date}T00:00:00Z`));

  const { boxes, totalHus, boxesSent, boxesMissingDetails } =
    prepareDailyReport(cartons);

  return (
    <section className="huout-sheet" aria-label="Daily HU-Out report">
      <header>
        <div className="huout-company">OMEGALINE | IBMS</div>
        <h2>Daily HU-Out report</h2>
        <p>{sentDate} · Sri Lanka time</p>
      </header>

      <div className="huout-totals">
        <span>
          Total HUs{boxesMissingDetails > 0 ? " (known)" : ""}:{" "}
          <strong>{formatNumber(totalHus)}</strong>
        </span>
        <span>
          Nested HUs (boxes sent): <strong>{formatNumber(boxesSent)}</strong>
        </span>
        <span>
          Boxes missing HU details:{" "}
          <strong>{formatNumber(boxesMissingDetails)}</strong>
        </span>
        <span>
          Pieces: <strong>{formatNumber(summary.pieces)}</strong>
        </span>
        <span>
          Batches: <strong>{formatNumber(summary.batches)}</strong>
        </span>
        <span>
          Saved content lines:{" "}
          <strong>{formatNumber(summary.contentLines)}</strong>
        </span>
      </div>

      {boxesMissingDetails > 0 && (
        <p>
          Some boxes have incomplete contents. Total HUs includes only the
          original HU numbers recorded for this date.
        </p>
      )}

      {boxes.length === 0 ? (
        <p>No stock was sent on this date.</p>
      ) : (
        <div className="huout-table-wrap">
          <table aria-label="Daily sent boxes and original HU contents">
            <thead>
              <tr>
                {headings.map((heading) => (
                  <th key={heading} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            {boxes.map(({ carton, lines, missingDetails }, index) => {
              const firstInBatch =
                index === 0 ||
                boxes[index - 1].carton.batchId !== carton.batchId;

              // Show the box even when an older dispatch has no saved lines.
              const displayLines = lines.length > 0 ? lines : [null];
              const rowCount = displayLines.length;
              const huOutLocation =
                text(carton.huOutLocation) || "Not recorded";

              const comments = [
                text(carton.comments),
                missingDetails
                  ? lines.length === 0
                    ? "No HU details saved"
                    : "Incomplete HU details"
                  : "",
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <tbody key={`${carton.batchId}/${carton.hu}`}>
                  {firstInBatch && (
                    <tr className="huout-batch">
                      <th colSpan={headings.length} scope="rowgroup">
                        Batch ID · {text(carton.batchId) || "—"}
                      </th>
                    </tr>
                  )}

                  {displayLines.map((line, lineIndex) => {
                    const firstLine = lineIndex === 0;

                    return (
                      <tr
                        key={`${originalHu(line)}/${lineIndex}`}
                        className={firstLine ? "huout-carton-start" : undefined}
                      >
                        {firstLine && (
                          <Fragment>
                            <td rowSpan={rowCount}>{sentDate}</td>
                            <td rowSpan={rowCount}>
                              {text(carton.sentTime) || "—"}
                            </td>

                            <td rowSpan={rowCount} className="huout-id">
                              {text(carton.hu) || "—"}
                              <div
                                style={{
                                  marginTop: "0.2em",
                                  whiteSpace: "normal",
                                  overflowWrap: "anywhere",
                                  lineHeight: 1.3,
                                }}
                              >
                                HU-Out location: {huOutLocation}
                              </div>
                            </td>
                          </Fragment>
                        )}

                        <td className="huout-id">{originalHu(line) || "—"}</td>
                        <td>{text(line?.po) || "—"}</td>
                        <td>{text(line?.sku) || "—"}</td>
                        <td>
                          {text(line?.segment) || text(carton.segment) || "—"}
                        </td>
                        <td className="num">{formatNumber(line?.pieces)}</td>

                        {firstLine && (
                          <Fragment>
                            <td rowSpan={rowCount} className="num">
                              {formatNumber(carton.pieces)}
                            </td>
                            <td rowSpan={rowCount}>{getMixingType(carton)}</td>
                            <td rowSpan={rowCount} className="num">
                              {formatNumber(getFillCm3(carton))}
                            </td>
                            <td rowSpan={rowCount} className="num">
                              {formatPercent(carton.fill)}
                            </td>
                            <td rowSpan={rowCount}>{comments}</td>
                          </Fragment>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </section>
  );
}
