import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  TextField,
} from "@mui/material";

import api from "../services/api.js";
import "./DailyHUOutReport.css";

const numbers = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 2,
});

const displayDay = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function sriLankaToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function ReportSheet({ report }) {
  const date = displayDay.format(new Date(`${report.date}T00:00:00Z`));
  const { summary, cartons } = report;

  return (
    <section className="huout-sheet">
      <header>
        <div className="huout-company">OMEGALINE | IBMS</div>
        <h2>Daily HU-Out report</h2>
        <p>{date} · Sri Lanka time</p>
      </header>

      <div className="huout-totals">
        <span>
          <strong>{numbers.format(summary.cartons)}</strong> cartons
        </span>
        <span>
          <strong>{numbers.format(summary.batches)}</strong> batches
        </span>
        <span>
          <strong>{numbers.format(summary.pieces)}</strong> pieces
        </span>
        <span>
          <strong>{numbers.format(summary.contentLines)}</strong> saved contents
          lines
        </span>
      </div>

      {cartons.length === 0 ? (
        <p>No stock was sent on this date.</p>
      ) : (
        <div className="huout-table-wrap">
          <table aria-label="Daily sent carton contents">
            <thead>
              <tr>
                <th>Sent time</th>
                <th>Carton HU</th>
                <th>Original HU</th>
                <th>PO number</th>
                <th>SKU</th>
                <th className="num">Line pieces</th>
                <th className="num">Carton pieces</th>
                <th className="num">Carton fill</th>
              </tr>
            </thead>

            {cartons.map((carton, index) => {
              const firstInBatch =
                index === 0 || cartons[index - 1].batchId !== carton.batchId;

              return (
                <tbody key={`${carton.batchId}/${carton.hu}`}>
                  {firstInBatch && (
                    <tr className="huout-batch">
                      <th colSpan={8} scope="rowgroup">
                        Batch ID · {carton.batchId}
                      </th>
                    </tr>
                  )}

                  {carton.lines.length === 0 ? (
                    <tr className="huout-carton-start">
                      <td>{carton.sentTime}</td>
                      <td className="huout-id">{carton.hu}</td>
                      <td colSpan={4}>
                        Contents breakdown unavailable for this send
                      </td>
                      <td className="num">{numbers.format(carton.pieces)}</td>
                      <td className="num">{numbers.format(carton.fill)}%</td>
                    </tr>
                  ) : (
                    carton.lines.map((line, lineIndex) => (
                      <tr
                        key={line.hu}
                        className={lineIndex === 0 ? "huout-carton-start" : ""}
                      >
                        {lineIndex === 0 && (
                          <Fragment>
                            <td rowSpan={carton.lines.length}>
                              {carton.sentTime}
                            </td>
                            <td
                              rowSpan={carton.lines.length}
                              className="huout-id"
                            >
                              {carton.hu}
                            </td>
                          </Fragment>
                        )}

                        <td className="huout-id">{line.hu}</td>
                        <td>{line.po || "—"}</td>
                        <td>{line.sku || "—"}</td>
                        <td className="num">{numbers.format(line.pieces)}</td>

                        {lineIndex === 0 && (
                          <Fragment>
                            <td rowSpan={carton.lines.length} className="num">
                              {numbers.format(carton.pieces)}
                            </td>
                            <td rowSpan={carton.lines.length} className="num">
                              {numbers.format(carton.fill)}%
                            </td>
                          </Fragment>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </section>
  );
}

export default function DailyHUOutReport() {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(sriLankaToday);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!open || !date) return;

    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      setReport(null);

      try {
        const response = await api.get("/hu-out/daily-report", {
          params: { date },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const body = response.data;
        if (
          body?.status !== "success" ||
          body.date !== date ||
          !body.summary ||
          !Array.isArray(body.cartons)
        ) {
          throw new Error(
            "The server returned an invalid daily HU-Out report.",
          );
        }

        setReport(body);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not load the daily HU-Out report.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [open, date, revision]);

  const currentReport = open && report?.date === date ? report : null;

  function openReport() {
    setReport(null);
    setError("");
    setOpen(true);
  }

  function changeDate(event) {
    setReport(null);
    setError("");
    setLoading(false);
    setDate(event.target.value);
  }

  return (
    <>
      <Button variant="contained" onClick={openReport}>
        Daily HU-Out report
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="xl"
      >
        <DialogTitle>Daily HU-Out report</DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                type="date"
                label="Sent date (Sri Lanka)"
                size="small"
                value={date}
                onChange={changeDate}
                slotProps={{
                  inputLabel: { shrink: true },
                  htmlInput: { min: "2000-01-01", max: "2099-12-31" },
                }}
              />

              <Button
                variant="outlined"
                disabled={loading || !date}
                onClick={() => setRevision((value) => value + 1)}
              >
                Refresh
              </Button>
            </Stack>

            {loading && <LinearProgress aria-label="Loading daily report" />}
            {error && <Alert severity="error">{error}</Alert>}
            {currentReport && <ReportSheet report={currentReport} />}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
          <Button
            variant="contained"
            disabled={loading || !currentReport?.cartons.length}
            onClick={() => window.print()}
          >
            Print / Save PDF
          </Button>
        </DialogActions>
      </Dialog>

      {currentReport &&
        createPortal(
          <div className="huout-print-root">
            <style>
              {`@media print {
                @page { size: A4 landscape; margin: 10mm; }
                html, body {
                  height: auto !important;
                  overflow: visible !important;
                }
                body > :not(.huout-print-root) { display: none !important; }
                body > .huout-print-root { display: block !important; }
              }`}
            </style>
            <ReportSheet report={currentReport} />
          </div>,
          document.body,
        )}
    </>
  );
}
