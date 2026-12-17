import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";
import "./Mergeable.css";
import ConfirmPackedDialog from "../components/stock/ConfirmPackedDialog.jsx";
import MixingPlanDialog from "../components/stock/MixingPlanDialog.jsx";

const numberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function filterOptions(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
}

function FilterSelect({ label, value, options, onChange }) {
  return (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{
        select: { displayEmpty: true },
        inputLabel: { shrink: true },
      }}
      sx={{ minWidth: 140 }}
    >
      <MenuItem value="">All</MenuItem>

      {options.map((option) => (
        <MenuItem key={option} value={option}>
          {option}
        </MenuItem>
      ))}
    </TextField>
  );
}

function CartonTable({ rows }) {
  return (
    <table className="mergeable-table">
      <thead>
        <tr>
          <th scope="col">Check</th>
          <th scope="col">HU number</th>
          <th scope="col">Desk</th>
          <th scope="col">Brand</th>
          <th scope="col">SEG</th>
          <th scope="col">Ship</th>
          <th scope="col">GSP</th>
          <th scope="col">PO / SKU / pieces</th>
          <th scope="col" className="mergeable-number">
            Qty
          </th>
          <th scope="col" className="mergeable-number">
            Fill %
          </th>
          <th scope="col" className="mergeable-number">
            Fill cm³
          </th>
        </tr>
      </thead>

      <tbody>
        {rows.map((row) => (
          <tr key={row.hu}>
            <td className="mergeable-check">
              <span
                className="mergeable-check-box"
                aria-label="Paper check box"
              />
            </td>
            <td className="mergeable-hu">{row.hu}</td>
            <td>{row.desk || "—"}</td>
            <td>{row.brand || "—"}</td>
            <td>{row.segment || "—"}</td>
            <td>{row.shipping || "—"}</td>
            <td>{row.gsp || "—"}</td>
            <td>
              {row.contents.map((line) => (
                <div
                  className="mergeable-content-line"
                  key={JSON.stringify([line.po, line.sku])}
                >
                  {line.po || "—"} / {line.sku || "—"} / {line.quantity}
                </div>
              ))}
            </td>
            <td className="mergeable-number">{row.quantity}</td>
            <td className="mergeable-number">
              {numberFormat.format(row.fill)}%
            </td>
            <td className="mergeable-number">
              {row.cm3 == null ? "—" : numberFormat.format(row.cm3)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Mergeable() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  const [brand, setBrand] = useState("");
  const [sku, setSku] = useState("");
  const [desk, setDesk] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadReport() {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/mergeable", {
          signal: controller.signal,
        });

        const body = response.data;

        if (
          body?.status !== "success" ||
          !Array.isArray(body.data) ||
          !Number.isFinite(Date.parse(body.generatedAt))
        ) {
          throw new Error("The server returned an invalid Mergeable list.");
        }

        if (!controller.signal.aborted) setReport(body);
      } catch (err) {
        if (controller.signal.aborted) return;

        setReport(null);
        setError(
          err.response?.data?.message ||
            err.message ||
            "Unable to load the Mergeable list.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadReport();
    return () => controller.abort();
  }, [version]);

  function refreshReport() {
    setLoading(true);
    setVersion((previous) => previous + 1);
  }

  function clearFilters() {
    setBrand("");
    setSku("");
    setDesk("");
    setSearch("");
  }

  const cartons = report?.data ?? [];

  // Keep the selected option visible even if it disappears after a refresh.
  const brands = filterOptions([brand, ...cartons.map((row) => row.brand)]);
  const desks = filterOptions([desk, ...cartons.map((row) => row.desk)]);
  const skus = filterOptions([
    sku,
    ...cartons.flatMap((row) => row.contents.map((line) => line.sku)),
  ]);

  const term = search.trim().toLowerCase();

  const rows = cartons.filter((row) => {
    if (brand && row.brand !== brand) return false;
    if (desk && row.desk !== desk) return false;
    if (sku && !row.contents.some((line) => line.sku === sku)) return false;
    if (!term) return true;

    const searchable = [
      row.hu,
      row.brand,
      row.desk,
      ...row.contents.flatMap((line) => [line.po, line.sku]),
    ];

    return searchable.some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(term),
    );
  });

  const totalPieces = rows.reduce((sum, row) => sum + row.quantity, 0);
  const generated = report
    ? dateFormat.format(new Date(report.generatedAt))
    : "";
  const canPrint = Boolean(report && !loading && !error && rows.length);

  const filters = [
    brand && `Brand: ${brand}`,
    sku && `SKU: ${sku}`,
    desk && `Desk: ${desk}`,
    term && `Search: ${search.trim()}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Box sx={{ display: "grid", gap: 1.5, minWidth: 0 }}>
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Typography variant="h5" fontWeight={700}>
          Mergeable
        </Typography>

        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button variant="outlined" onClick={refreshReport} disabled={loading}>
            Refresh
          </Button>

          <MixingPlanDialog />
          <ConfirmPackedDialog onCompleted={refreshReport} />

          <Button
            variant="contained"
            disabled={!canPrint}
            onClick={() => window.print()}
          >
            Print daily check sheet
          </Button>
        </Stack>
      </Stack>

      <Stack
        direction="row"
        sx={{
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1.5,
        }}
      >
        <TextField
          size="small"
          label="Search HU, PO or SKU"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <FilterSelect
          label="Brand"
          value={brand}
          options={brands}
          onChange={setBrand}
        />

        <FilterSelect
          label="SKU"
          value={sku}
          options={skus}
          onChange={setSku}
        />

        <FilterSelect
          label="Desk"
          value={desk}
          options={desks}
          onChange={setDesk}
        />

        <Button onClick={clearFilters}>Clear filters</Button>
      </Stack>

      {loading && <LinearProgress aria-label="Loading Mergeable list" />}

      {error && (
        <Alert
          severity="error"
          action={<Button onClick={refreshReport}>Retry</Button>}
        >
          {error}
        </Alert>
      )}

      {report && !loading && (
        <>
          <Typography variant="body2">
            {rows.length} cartons · {totalPieces} pieces · Fill 85%–120%
            {" · "}Stock as of {generated} (Sri Lanka)
          </Typography>

          {rows.length ? (
            <div className="mergeable-screen-table">
              <CartonTable rows={rows} />
            </div>
          ) : (
            <Alert severity="info">
              {cartons.length
                ? "No cartons match these filters."
                : "No active cartons meet the daily check criteria."}
            </Alert>
          )}
        </>
      )}

      {canPrint &&
        createPortal(
          <section className="mergeable-print-sheet">
            <h1>Omegaline IBMS — Daily pre-HU-Out check</h1>
            <p>Stock as of {generated} (Sri Lanka) · Fill range 85%–120%</p>
            <p>
              {rows.length} cartons · {totalPieces} pieces
              {filters ? ` · ${filters}` : " · All desks and brands"}
            </p>

            <CartonTable rows={rows} />

            <p className="mergeable-signature">
              Checked by: ______________________
              {"　　　 "}
              Date / time: ______________________
            </p>
          </section>,
          document.body,
        )}
    </Box>
  );
}
