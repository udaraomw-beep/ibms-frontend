import { useEffect, useRef, useState } from "react";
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
import openReportPreview from "../utils/openReportPreview.js";
import DailySentReportSheet from "./DailySentReportSheet.jsx";
import "./DailyHUOutReport.css";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function sriLankaToday() {
  const parts = dateFormatter.formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export default function DailyHUOutReport() {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(sriLankaToday);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [revision, setRevision] = useState(0);

  const reportRef = useRef(null);
  const currentReport = open && report?.date === date ? report : null;
  const canPreview = !loading && Boolean(currentReport?.cartons.length);

  useEffect(() => {
    if (!open || !date) return;

    const controller = new AbortController();

    async function loadReport() {
      setLoading(true);
      setError("");
      setReport(null);

      try {
        const { data } = await api.get("/hu-out/daily-report", {
          params: { date },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (
          data?.status !== "success" ||
          data.date !== date ||
          !data.summary ||
          !Array.isArray(data.cartons)
        ) {
          throw new Error(
            "The server returned an invalid daily HU-Out report.",
          );
        }

        setReport(data);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not load the daily HU-Out report.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReport();
    return () => controller.abort();
  }, [open, date, revision]);

  function openReport() {
    setReport(null);
    setError("");
    setPreviewError("");
    setLoading(Boolean(date));
    setOpen(true);
  }

  function changeDate(event) {
    const nextDate = event.target.value;

    setDate(nextDate);
    setReport(null);
    setError("");
    setPreviewError("");
    setLoading(Boolean(nextDate));
  }

  function refreshReport() {
    setReport(null);
    setError("");
    setPreviewError("");
    setLoading(true);
    setRevision((value) => value + 1);
  }

  function handlePreview() {
    if (!canPreview || !reportRef.current) return;

    const title = `Daily HU-Out report · ${currentReport.date}`;
    setPreviewError("");

    try {
      openReportPreview(reportRef.current, title);
    } catch (err) {
      setPreviewError(
        err?.message || "Could not open the daily HU-Out report preview.",
      );
    }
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
        aria-labelledby="daily-hu-out-report-title"
      >
        <DialogTitle id="daily-hu-out-report-title">
          Daily HU-Out report
        </DialogTitle>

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
                onClick={refreshReport}
              >
                Refresh
              </Button>
            </Stack>

            {loading && <LinearProgress aria-label="Loading daily report" />}
            {error && <Alert severity="error">{error}</Alert>}
            {previewError && <Alert severity="warning">{previewError}</Alert>}

            {currentReport && (
              <div ref={reportRef}>
                <DailySentReportSheet report={currentReport} />
              </div>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>

          <Button
            variant="contained"
            disabled={!canPreview}
            onClick={handlePreview}
          >
            Preview report
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
