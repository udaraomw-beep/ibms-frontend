import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";

export default function HUScanner({
  enabled,
  onScan,
  pendingCount,
  maxBatchSize,
  focusVersion = 0,
}) {
  const [hu, setHu] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const batchFull = pendingCount >= maxBatchSize;
  const canScan = enabled && !batchFull;

  useEffect(() => {
    if (canScan) {
      inputRef.current?.focus();
    }
  }, [canScan, focusVersion]);

  function handleSubmit(event) {
    event.preventDefault();

    const text = hu.trim();
    if (!canScan || !text) return;

    // Keep each HU as text to preserve all 20 digits and any leading zeros.
    const numbers = text.split(/\s+/);
    const invalid = numbers.find((number) => !/^\d{20}$/.test(number));

    if (invalid) {
      setError(`Check "${invalid}". Each HU must contain exactly 20 digits.`);
      inputRef.current?.focus();
      return;
    }

    const remaining = [];
    let firstIssue = "";

    for (const number of numbers) {
      const result = onScan(number);

      if (!result.success) {
        remaining.push(number);

        if (!firstIssue) {
          firstIssue = `${number}: ${result.message}`;
        }
      }
    }

    setHu(remaining.join("\n"));

    if (remaining.length > 0) {
      const added = numbers.length - remaining.length;
      setError(
        `${added} added. ${remaining.length} left in the scan box. ${firstIssue}`,
      );
    } else {
      setError("");
    }

    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    // A scanner sends Enter after a barcode. Shift+Enter adds a line manually.
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      handleSubmit(event);
    }
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Scan HU Barcodes
      </Typography>

      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Scan one HU and press Enter, or paste a list from Excel and click Add to
        List.
      </Typography>

      <Box
        component="form"
        onSubmit={handleSubmit}
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "stretch", sm: "flex-start" },
          gap: 2,
        }}
      >
        <TextField
          fullWidth
          multiline
          minRows={1}
          maxRows={6}
          inputRef={inputRef}
          label="HU numbers"
          placeholder="Scan a barcode or paste one HU per line"
          value={hu}
          disabled={!canScan}
          autoComplete="off"
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            setHu(event.target.value);
            setError("");
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <QrCodeScannerIcon />
              </InputAdornment>
            ),
          }}
        />

        <Button
          variant="contained"
          type="submit"
          disabled={!canScan || !hu.trim()}
          sx={{ minWidth: 130, minHeight: 56 }}
        >
          Add to List
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}

      {batchFull ? (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Batch limit reached. Register the current list before adding more HUs.
        </Alert>
      ) : (
        <Typography
          variant="body2"
          color={enabled ? "success.main" : "text.secondary"}
          sx={{ mt: 2 }}
        >
          {enabled
            ? "Ready for continuous scanning."
            : "Scanner temporarily disabled."}
        </Typography>
      )}
    </Paper>
  );
}
