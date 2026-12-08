import { useEffect, useId, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

const formatNumber = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

function numberText(value, suffix = "") {
  if (value == null || value === "") return "—";

  const number = Number(value);
  return Number.isFinite(number)
    ? `${formatNumber.format(number)}${suffix}`
    : "—";
}

function CartonContents({ hu, api }) {
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await api.get(
          `/mixing/contents/${encodeURIComponent(hu)}`,
          { signal: controller.signal },
        );

        const result = response.data;
        const contents = result?.data?.contents;

        if (
          result?.status !== "success" ||
          result.data?.carton?.handling_unit_id !== hu ||
          !Array.isArray(contents)
        ) {
          throw new Error("The API returned an unexpected carton response.");
        }

        if (!controller.signal.aborted) setLines(contents);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load carton contents.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [api, hu, attempt]);

  if (loading) {
    return (
      <Stack direction="row" spacing={1} alignItems="center" role="status">
        <CircularProgress size={16} />
        <Typography variant="body2">Loading carton contents…</Typography>
      </Stack>
    );
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            size="small"
            color="inherit"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Retry
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  if (lines.length === 0) {
    return (
      <Typography variant="body2">
        No content lines were returned for this carton.
      </Typography>
    );
  }

  return (
    <Box sx={{ overflowX: "auto" }}>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        Contents of HU {hu}
      </Typography>

      <Table size="small" aria-label={`Contents of HU ${hu}`}>
        <TableHead>
          <TableRow>
            <TableCell>SKU</TableCell>
            <TableCell>Production order</TableCell>
            <TableCell>Origin HU</TableCell>
            <TableCell align="right">Pieces</TableCell>
            <TableCell align="right">Full carton qty</TableCell>
            <TableCell align="right">Fill contribution</TableCell>
            <TableCell align="right">Volume (cm³)</TableCell>
          </TableRow>
        </TableHead>

        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.content_id}>
              <TableCell>{line.sku ?? "—"}</TableCell>
              <TableCell>{line.production_order ?? "—"}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>
                {line.origin_hu ?? "—"}
              </TableCell>
              <TableCell align="right">{numberText(line.quantity)}</TableCell>
              <TableCell align="right">
                {numberText(line.standard_full_quantity)}
              </TableCell>
              <TableCell align="right">
                {numberText(line.fill_percentage, "%")}
              </TableCell>
              <TableCell align="right">{numberText(line.fill_cm3)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

export default function StockCartonRows({ row, api, columnCount, children }) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  const hu = row.handling_unit_id;
  const mixed = [true, 1, "1"].includes(row.is_mixed);

  const toggle = mixed ? (
    <Button
      size="small"
      variant={open ? "outlined" : "text"}
      aria-label={`${open ? "Hide" : "View"} mixed contents of HU ${hu}`}
      aria-expanded={open}
      aria-controls={open ? detailId : undefined}
      onClick={(event) => {
        event.stopPropagation();
        setOpen((value) => !value);
      }}
      sx={{ minWidth: 0, px: 0.75, py: 0, whiteSpace: "nowrap" }}
    >
      {open ? "Mixed · Hide" : "Mixed · View"}
    </Button>
  ) : null;

  return (
    <>
      {children(toggle)}

      {mixed && open && (
        <TableRow>
          <TableCell
            id={detailId}
            colSpan={columnCount}
            sx={{ bgcolor: "action.hover", px: 2, py: 1 }}
          >
            <CartonContents hu={hu} api={api} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
