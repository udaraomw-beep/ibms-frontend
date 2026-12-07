
import {
  Paper,
  Box,
  Typography,
  Skeleton,
} from "@mui/material";

const ITEMS = [
  {
    label: "Total HUs",
    field: "total_hus",
    color: "#2563EB",
  },
  {
    label: "Active",
    field: "active_hus",
    color: "#0D9488",
  },
  {
    label: "Review",
    field: "review_hus",
    color: "#D97706",
  },
  {
    label: "QTY",
    field: "total_quantity",
    color: "#173B59",
  },
  {
    label: "Incomplete",
    field: "incomplete_hus",
    color: "#D97706",
  },
  {
    label: "Full",
    field: "full_hus",
    color: "#0D9488",
  },
  {
    label: "Empty",
    field: "empty_hus",
    color: "#64748B",
  },
];

function formatNumber(value) {
  if (value === null || value === undefined) {
    return "—";
  }

  return Number(value).toLocaleString("en-US");
}

export default function StockSummary({
  summary,
  loading,
  filtered = false,
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        px: 1.5,
        py: 0.8,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        columnGap: 2,
        rowGap: 0.8,
        borderRadius: 1,
      }}
    >
      {ITEMS.map((item) => (
        <Box
          key={item.field}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.7,
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ whiteSpace: "nowrap" }}
          >
            {item.label}:
          </Typography>

          {loading ? (
            <Skeleton width={28} />
          ) : (
            <Typography
              component="span"
              sx={{
                fontSize: 14,
                fontWeight: 700,
                color: item.color,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatNumber(summary?.[item.field])}
            </Typography>
          )}
        </Box>
      ))}

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ ml: "auto" }}
      >
        {filtered ? "Filtered stock" : "All stock"}
      </Typography>
    </Paper>
  );
}
