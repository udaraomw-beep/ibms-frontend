import {
  Box,
  Checkbox,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
} from "@mui/material";

import api from "../../services/api.js";
import StockCartonRows from "./StockCartonRows.jsx";
import ReviewHUAction from "./ReviewHUAction.jsx";

const HU_COLUMN = {
  field: "handling_unit_id",
  label: "HU Number",
  sort: "hu",
  width: 174,
  sticky: true,
};

const SELECT_COLUMN = {
  field: "archive_selection",
  label: "Select this page",
  width: 44,
};

const COMPACT_COLUMNS = [
  { field: "registered_at", label: "Date", sort: "registeredAt", width: 76 },
  { field: "production_order", label: "PO", width: 80 },
  { field: "sku", label: "SKU", sort: "sku", width: 135 },
  { field: "brand", label: "Brand", sort: "brand", width: 50 },
  { field: "stock_segment", label: "SEG", width: 46 },
  {
    field: "current_quantity",
    label: "QTY",
    sort: "quantity",
    width: 48,
    numeric: true,
  },
  { field: "full_quantity", label: "FULL", width: 48, numeric: true },
  { field: "gsp", label: "GSP", width: 46 },
  { field: "tpp", label: "TPP", width: 46 },
  { field: "shipping_method", label: "Ship", width: 48 },
  {
    field: "fill_percentage",
    label: "Box Fill %",
    sort: "fillPercentage",
    width: 100,
  },
  { field: "desk_location_name", label: "Location", width: 112 },
  { field: "status", label: "Status", width: 165 },
];

const DETAIL_COLUMNS = [
  {
    field: "source_quantity",
    label: "Original QTY",
    width: 90,
    numeric: true,
  },
  { field: "fill_cm3", label: "Est. CM³", width: 100, numeric: true },
  { field: "batch_number", label: "Batch", width: 100 },
  { field: "material_number", label: "Material", width: 140 },
  { field: "description", label: "Description", width: 200 },
  { field: "mes_location", label: "MES Location", width: 110 },
  {
    field: "registered_at",
    label: "Registered Date & Time",
    sort: "registeredAt",
    width: 155,
    fullDate: true,
  },
  {
    field: "updated_at",
    label: "Last Updated",
    width: 155,
    fullDate: true,
  },
];

function isSelectableEmptyHU(record) {
  return (
    typeof record.handling_unit_id === "string" &&
    /^\d{20}$/.test(record.handling_unit_id) &&
    record.current_quantity === 0 &&
    record.contents_status === "EMPTY"
  );
}

function formatDate(value, includeTime = false) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const options = {
    timeZone: "Asia/Colombo",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  };

  if (includeTime) {
    Object.assign(options, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  }

  return date.toLocaleString("en-GB", options);
}

function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined) return "—";

  const number = Number(value);
  if (!Number.isFinite(number)) return "—";

  return number.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function FillBar({ value }) {
  if (value === null || value === undefined) return "—";

  const percentage = Number(value);
  if (!Number.isFinite(percentage)) return "—";

  const color =
    percentage > 120 ? "#DC2626" : percentage >= 85 ? "#0D9488" : "#D97706";

  return (
    <Tooltip title={`This box is about ${percentage.toFixed(0)}% full`} arrow>
      <Box sx={{ minWidth: 70 }}>
        <Typography
          sx={{ fontSize: 11, fontWeight: 600, lineHeight: 1.2, color }}
        >
          {percentage.toFixed(0)}%
        </Typography>

        <LinearProgress
          variant="determinate"
          value={Math.min(Math.max(percentage, 0), 100)}
          sx={{
            mt: 0.4,
            height: 5,
            borderRadius: 0.5,
            backgroundColor: "#E2E8F0",
            "& .MuiLinearProgress-bar": { backgroundColor: color },
          }}
        />
      </Box>
    </Tooltip>
  );
}

function StockStatus({ status }) {
  const active = status === "ACTIVE";
  const label = active
    ? "Active"
    : status === "PENDING_REVIEW"
      ? "Review"
      : status || "Unknown";

  return (
    <Tooltip title={status || "Unknown"}>
      <Box
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.6,
          color: active ? "#0D9488" : "#D97706",
          fontWeight: 600,
          fontSize: 11,
        }}
      >
        <Box
          sx={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            backgroundColor: "currentColor",
            flexShrink: 0,
          }}
        />
        {label}
      </Box>
    </Tooltip>
  );
}

function renderCell(record, column, onRevalidated) {
  const field = column.field;

  switch (field) {
    case "desk_location_name":
      return (
        <span style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>
          {record.desk_location_name || "—"}
        </span>
      );

    case "registered_at":
    case "updated_at":
      return formatDate(record[field], column.fullDate);

    case "handling_unit_id":
      return (
        <Typography
          sx={{
            fontFamily: "monospace",
            fontSize: 11.5,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          {record.handling_unit_id}
        </Typography>
      );

    case "current_quantity":
      return (
        <Box
          component="span"
          sx={{
            fontWeight: 700,
            color:
              record.current_quantity !== record.source_quantity
                ? "#0D9488"
                : "#172B3A",
          }}
        >
          {formatNumber(record.current_quantity)}
        </Box>
      );

    case "source_quantity":
    case "full_quantity":
      return formatNumber(record[field]);

    case "fill_cm3":
      return formatNumber(record[field], 2);

    case "fill_percentage":
      return <FillBar value={record.fill_percentage} />;

    case "status":
      return (
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            whiteSpace: "nowrap",
          }}
        >
          <StockStatus status={record.status} />

          {record.status === "PENDING_REVIEW" && onRevalidated && (
            <ReviewHUAction record={record} onActivated={onRevalidated} />
          )}
        </Box>
      );

    case "description":
      return (
        <Tooltip title={record.description || ""}>
          <Box
            sx={{
              maxWidth: 190,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {record.description || "—"}
          </Box>
        </Tooltip>
      );

    case "shipping_method":
    case "brand":
      return record[field] || "Unknown";

    default:
      return record[field] ?? "—";
  }
}

export default function StockTable({
  records,
  loading,
  total,
  page,
  limit,
  sortBy,
  sortOrder,
  onSort,
  onPageChange,
  onLimitChange,
  showDetails = false,
  archiveSelectionEnabled = false,
  selectedHUs = [],
  onSelectedHUsChange,
  onRevalidated,
}) {
  const showSelection =
    archiveSelectionEnabled && typeof onSelectedHUsChange === "function";

  const columns = [
    HU_COLUMN,
    ...(showSelection ? [SELECT_COLUMN] : []),
    ...COMPACT_COLUMNS,
    ...(showDetails ? DETAIL_COLUMNS : []),
  ];

  const selectedSet = new Set(selectedHUs);
  const pageHUs = showSelection
    ? records.filter(isSelectableEmptyHU).map((row) => row.handling_unit_id)
    : [];

  const selectedOnPage = pageHUs.filter((hu) => selectedSet.has(hu)).length;
  const wholePageSelected =
    pageHUs.length > 0 && selectedOnPage === pageHUs.length;

  const safePage = Math.min(
    page - 1,
    Math.max(0, Math.ceil(total / limit) - 1),
  );

  const minTableWidth = columns.reduce((sum, column) => sum + column.width, 0);

  function changeSelection(huNumbers, checked) {
    if (!showSelection || loading) return;

    const next = new Set(selectedHUs);

    for (const hu of huNumbers) {
      if (checked) next.add(hu);
      else next.delete(hu);
    }

    onSelectedHUsChange([...next]);
  }

  function renderHeader(column) {
    if (column === SELECT_COLUMN) {
      return (
        <Tooltip title="Select or clear all empty HUs on this page">
          <span>
            <Checkbox
              size="small"
              checked={wholePageSelected}
              indeterminate={selectedOnPage > 0 && !wholePageSelected}
              disabled={loading || pageHUs.length === 0}
              onChange={(event) =>
                changeSelection(pageHUs, event.target.checked)
              }
              inputProps={{ "aria-label": "Select all empty HUs on this page" }}
              sx={{
                p: 0.25,
                color: "#FFFFFF",
                "&.Mui-checked, &.MuiCheckbox-indeterminate": {
                  color: "#FFFFFF",
                },
              }}
            />
          </span>
        </Tooltip>
      );
    }

    if (!column.sort) return column.label;

    return (
      <TableSortLabel
        active={sortBy === column.sort}
        direction={sortBy === column.sort ? sortOrder : "asc"}
        onClick={() => onSort(column.sort)}
        sx={{
          color: "#FFFFFF !important",
          whiteSpace: "nowrap",
          "& .MuiTableSortLabel-icon": {
            fontSize: 13,
            mx: 0.2,
            color: "#FFFFFF !important",
          },
        }}
      >
        {column.label}
      </TableSortLabel>
    );
  }

  function renderRowCell(record, column, mixedButton) {
    if (column === SELECT_COLUMN) {
      const hu = record.handling_unit_id;

      return (
        <Checkbox
          size="small"
          checked={selectedSet.has(hu)}
          disabled={loading || !isSelectableEmptyHU(record)}
          onChange={(event) => changeSelection([hu], event.target.checked)}
          inputProps={{ "aria-label": `Select HU ${hu}` }}
          sx={{ p: 0.25 }}
        />
      );
    }

    if (column.field === "sku" && mixedButton) return mixedButton;

    return renderCell(record, column, onRevalidated);
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        display: "flex",
        flexDirection: "column",
        flex: "1 1 0",
        minHeight: 180,
        minWidth: 0,
        overflow: "hidden",
        borderRadius: 1,
      }}
    >
      <Box
        sx={{
          px: 1.5,
          py: 0.7,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid #DCE4EC",
          backgroundColor: "#FFFFFF",
        }}
      >
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: "#173B59" }}>
          Active Stock Sheet
        </Typography>

        <Typography variant="caption" color="text.secondary">
          {loading
            ? "Loading stock..."
            : `${total.toLocaleString()} matching HUs`}
        </Typography>
      </Box>

      {loading && <LinearProgress sx={{ height: 3, flexShrink: 0 }} />}

      <TableContainer sx={{ flex: "1 1 0", minHeight: 0, overflow: "auto" }}>
        <Table
          stickyHeader
          size="small"
          sx={{
            minWidth: minTableWidth,
            borderCollapse: "separate",
            borderSpacing: 0,
            tableLayout: "fixed",
          }}
        >
          <colgroup>
            {columns.map((column, index) => (
              <col
                key={`${column.field}-${index}`}
                style={{ width: column.width }}
              />
            ))}
          </colgroup>

          <TableHead>
            <TableRow>
              {columns.map((column, index) => (
                <TableCell
                  key={`${column.field}-${index}`}
                  align={
                    column === SELECT_COLUMN
                      ? "center"
                      : column.numeric
                        ? "right"
                        : "left"
                  }
                  sortDirection={
                    column.sort && sortBy === column.sort ? sortOrder : false
                  }
                  sx={{
                    height: 31,
                    px: 0.8,
                    py: 0.5,
                    fontSize: 11.5,
                    fontWeight: 600,
                    lineHeight: 1.3,
                    whiteSpace: "nowrap",
                    color: "#FFFFFF",
                    backgroundColor: "#173B59",
                    borderRight: "1px solid #365269",
                    ...(column.sticky
                      ? { position: "sticky", left: 0, top: 0, zIndex: 4 }
                      : { zIndex: 3 }),
                  }}
                >
                  {renderHeader(column)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {records.map((record, rowIndex) => {
              const selected =
                showSelection && selectedSet.has(record.handling_unit_id);

              const rowColor = selected
                ? "#E2EDFF"
                : rowIndex % 2 === 0
                  ? "#FFFFFF"
                  : "#F1F5F9";

              return (
                <StockCartonRows
                  key={record.handling_unit_id}
                  row={record}
                  api={api}
                  columnCount={columns.length}
                >
                  {(mixedButton) => (
                    <TableRow
                      sx={{
                        backgroundColor: rowColor,
                        "&:hover": { backgroundColor: "#E5F0FF" },
                        "&:hover .sticky-hu-cell": {
                          backgroundColor: "#E5F0FF",
                        },
                      }}
                    >
                      {columns.map((column, columnIndex) => (
                        <TableCell
                          key={`${column.field}-${columnIndex}`}
                          className={
                            column.sticky ? "sticky-hu-cell" : undefined
                          }
                          align={
                            column === SELECT_COLUMN
                              ? "center"
                              : column.numeric
                                ? "right"
                                : "left"
                          }
                          sx={{
                            height: 32,
                            px: 0.8,
                            py: 0.4,
                            fontSize: 11.5,
                            lineHeight: 1.3,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            borderBottom: "1px solid #DCE4EC",
                            borderRight: "1px solid #E2E8F0",
                            ...(column.sticky
                              ? {
                                  position: "sticky",
                                  left: 0,
                                  zIndex: 2,
                                  backgroundColor: rowColor,
                                  boxShadow: "2px 0 3px rgba(0,0,0,0.04)",
                                }
                              : {}),
                          }}
                        >
                          {renderRowCell(record, column, mixedButton)}
                        </TableCell>
                      ))}
                    </TableRow>
                  )}
                </StockCartonRows>
              );
            })}

            {!loading && records.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  align="center"
                  sx={{ py: 6 }}
                >
                  <Typography variant="body2" color="text.secondary">
                    No matching HUs found.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={total}
        page={safePage}
        rowsPerPage={limit}
        rowsPerPageOptions={[10, 25, 50, 100]}
        labelRowsPerPage="Rows:"
        onPageChange={(_event, newPage) => {
          if (!loading) onPageChange(newPage + 1);
        }}
        onRowsPerPageChange={(event) => {
          if (!loading) onLimitChange(Number(event.target.value));
        }}
        sx={{
          flexShrink: 0,
          borderTop: "1px solid #DCE4EC",
          "& .MuiTablePagination-toolbar": { minHeight: 39, px: 1.5 },
          "& .MuiTablePagination-selectLabel": { fontSize: 12 },
          "& .MuiTablePagination-displayedRows": { fontSize: 12 },
          "& .MuiTablePagination-select": { fontSize: 12 },
        }}
      />
    </Paper>
  );
}
