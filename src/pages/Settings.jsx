import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";

const ENDPOINT = "/settings/desk-numbering";
const MAX_NUMBER = 2147483647;

const sriLankaDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const displayDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "2-digit",
});

function todayInSriLanka() {
  const parts = sriLankaDate.formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function earliestStartDate(lastWorkDate) {
  const today = todayInSriLanka();
  if (!lastWorkDate || lastWorkDate < today) return today;

  const day = new Date(`${lastWorkDate}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

function formatDate(value) {
  return value ? displayDate.format(new Date(`${value}T00:00:00Z`)) : "—";
}

function messageOf(error, fallback) {
  return error.response?.data?.message || error.message || fallback;
}

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [prefix, setPrefix] = useState("");
  const [startingNumber, setStartingNumber] = useState("");
  const [startDate, setStartDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const actionLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const { data } = await api.get(ENDPOINT, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const result = data?.data;
        if (
          data?.status !== "success" ||
          result?.qrValue !== "DESK-01" ||
          !result.current
        ) {
          throw new Error("The server returned incomplete desk settings.");
        }

        setSettings(result);
        setPrefix(result.pending?.prefix ?? result.current.prefix ?? "");
        setStartingNumber(
          result.pending ? String(result.pending.startingNumber) : "",
        );
        setStartDate(
          result.pending?.startDate ??
            earliestStartDate(result.current.lastWorkDate),
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        setSettings(null);
        setError(messageOf(err, "Could not load the desk settings."));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [refreshKey]);

  const pending = settings?.pending;
  const busy = loading || working;
  const cleanPrefix = prefix.trim();
  const number = Number(startingNumber);
  const minDate = earliestStartDate(settings?.current.lastWorkDate);

  const validPrefix =
    cleanPrefix.length > 0 &&
    cleanPrefix.length <= 80 &&
    !/[\u0000-\u001f\u007f]/.test(cleanPrefix);

  const validNumber =
    /^\d+$/.test(startingNumber) &&
    Number.isInteger(number) &&
    number >= 1 &&
    number <= MAX_NUMBER;

  const sameAsPending =
    pending?.prefix === cleanPrefix &&
    pending?.startingNumber === number &&
    pending?.startDate === startDate;

  const canSave =
    Boolean(settings) &&
    !busy &&
    validPrefix &&
    validNumber &&
    Boolean(startDate) &&
    startDate >= minDate &&
    !sameAsPending;

  function clearFeedback() {
    setError("");
    setSuccess("");
  }

  function reload() {
    setLoading(true);
    setRefreshKey((value) => value + 1);
  }

  async function saveSettings(event) {
    event.preventDefault();
    if (!canSave || actionLock.current) return;

    actionLock.current = true;
    setWorking(true);
    clearFeedback();

    try {
      const { data } = await api.put(ENDPOINT, {
        prefix: cleanPrefix,
        startingNumber: number,
        startDate,
      });

      if (data?.status !== "success" || !data.data?.pending) {
        throw new Error("Could not confirm the save. Refresh Settings.");
      }

      setSuccess(data.message || "Scheduled change saved.");
      reload();
    } catch (err) {
      setError(messageOf(err, "Could not save the scheduled change."));
    } finally {
      actionLock.current = false;
      setWorking(false);
    }
  }

  async function cancelScheduledChange() {
    if (!cancelTarget || busy || actionLock.current) return;

    actionLock.current = true;
    setWorking(true);
    clearFeedback();

    try {
      // Send the saved schedule shown in the confirmation dialog.
      // The editable form may contain different, unsaved values.
      const { data } = await api.post(`${ENDPOINT}/cancel`, {
        prefix: cancelTarget.prefix,
        startingNumber: cancelTarget.startingNumber,
        startDate: cancelTarget.startDate,
      });

      if (data?.status !== "success") {
        throw new Error("Could not confirm cancellation. Refresh Settings.");
      }

      setSuccess(data.message || "Scheduled change cancelled.");
      reload();
    } catch (err) {
      setError(messageOf(err, "Could not cancel the scheduled change."));
    } finally {
      setCancelTarget(null);
      actionLock.current = false;
      setWorking(false);
    }
  }

  return (
    <Stack spacing={2} sx={{ width: "100%", maxWidth: 900 }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={2}
      >
        <Typography variant="h5" component="h1" fontWeight={700}>
          Settings
        </Typography>

        <Button
          variant="outlined"
          disabled={busy}
          onClick={() => {
            clearFeedback();
            reload();
          }}
        >
          Refresh
        </Button>
      </Stack>

      {busy && <LinearProgress aria-label="Updating desk settings" />}
      {error && <Alert severity="error">{error}</Alert>}
      {success && <Alert severity="success">{success}</Alert>}

      {settings && (
        <>
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            <Stack spacing={1.5}>
              <Typography variant="h6" component="h2" fontWeight={700}>
                Desk numbering · {settings.qrValue}
              </Typography>

              <Box>
                <Typography variant="body2" color="text.secondary">
                  Current location
                </Typography>
                <Typography variant="h6" fontWeight={700}>
                  {settings.currentLocationName || "Awaiting first scan"}
                </Typography>
              </Box>

              <Typography variant="body2">
                Last working date: {formatDate(settings.current.lastWorkDate)}
              </Typography>

              <Divider />

              <Stack spacing={1} alignItems="flex-start">
                <Typography variant="subtitle2" fontWeight={700}>
                  Scheduled change
                </Typography>

                {pending ? (
                  <>
                    <Typography variant="body2">
                      First scan on or after {formatDate(pending.startDate)}:{" "}
                      <strong>
                        {pending.prefix}
                        {pending.startingNumber}
                      </strong>
                    </Typography>

                    <Button
                      color="warning"
                      variant="outlined"
                      size="small"
                      disabled={busy}
                      onClick={() => setCancelTarget({ ...pending })}
                    >
                      Cancel scheduled change
                    </Button>
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No change scheduled.
                  </Typography>
                )}
              </Stack>
            </Stack>
          </Paper>

          <Paper
            component="form"
            variant="outlined"
            onSubmit={saveSettings}
            sx={{ p: 2.5 }}
          >
            <Stack spacing={2}>
              <Box>
                <Typography variant="h6" component="h2" fontWeight={700}>
                  {pending ? "Edit scheduled change" : "Schedule a change"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  The first HU-In or HU-Out desk scan on or after the start date
                  uses the starting number.
                </Typography>
              </Box>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                alignItems="flex-start"
              >
                <TextField
                  required
                  fullWidth
                  size="small"
                  label="Location prefix"
                  placeholder="IBMS Desk-L-"
                  value={prefix}
                  disabled={busy}
                  onChange={(event) => {
                    setPrefix(event.target.value);
                    clearFeedback();
                  }}
                  slotProps={{ htmlInput: { maxLength: 80 } }}
                  helperText="Include the final dash if staff use one."
                />

                <TextField
                  required
                  fullWidth
                  size="small"
                  label="Starting number"
                  placeholder="50"
                  value={startingNumber}
                  disabled={busy}
                  error={startingNumber !== "" && !validNumber}
                  helperText={
                    startingNumber !== "" && !validNumber
                      ? "Enter a whole number from 1 to 2147483647."
                      : "Number to use on the first scan."
                  }
                  onChange={(event) => {
                    setStartingNumber(event.target.value);
                    clearFeedback();
                  }}
                  slotProps={{ htmlInput: { inputMode: "numeric" } }}
                />

                <TextField
                  required
                  fullWidth
                  size="small"
                  type="date"
                  label="Start date (Sri Lanka)"
                  value={startDate}
                  disabled={busy}
                  error={Boolean(startDate) && startDate < minDate}
                  helperText={`Earliest date: ${formatDate(minDate)}`}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    clearFeedback();
                  }}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { min: minDate },
                  }}
                />
              </Stack>

              {validPrefix && validNumber && (
                <Typography variant="body2">
                  First location label:{" "}
                  <strong>
                    {cleanPrefix}
                    {number}
                  </strong>
                </Typography>
              )}

              <Box>
                <Button type="submit" variant="contained" disabled={!canSave}>
                  {pending
                    ? "Update scheduled change"
                    : "Save scheduled change"}
                </Button>
              </Box>
            </Stack>
          </Paper>
        </>
      )}

      <Dialog
        open={Boolean(cancelTarget)}
        onClose={() => {
          if (!actionLock.current) setCancelTarget(null);
        }}
        aria-labelledby="cancel-desk-schedule-title"
      >
        <DialogTitle id="cancel-desk-schedule-title">
          Cancel scheduled change?
        </DialogTitle>

        <DialogContent>
          {cancelTarget && (
            <DialogContentText>
              Remove the change to{" "}
              <strong>
                {cancelTarget.prefix}
                {cancelTarget.startingNumber}
              </strong>{" "}
              scheduled for {formatDate(cancelTarget.startDate)}? The desk will
              continue its current numbering.
            </DialogContentText>
          )}
        </DialogContent>

        <DialogActions>
          <Button
            autoFocus
            disabled={working}
            onClick={() => setCancelTarget(null)}
          >
            Keep scheduled change
          </Button>
          <Button
            color="warning"
            variant="contained"
            disabled={working}
            onClick={cancelScheduledChange}
          >
            Cancel scheduled change
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
