
import {
  Paper,
  Box,
  Stack,
  Typography,
  TextField,
  Button,
  Autocomplete,
  MenuItem,
  Alert,
} from "@mui/material";

// =========================================
// AVAILABLE FILTER DEFINITIONS
// =========================================

const MULTI_FILTERS = [
  { key: "brand", label: "Brand" },
  { key: "segment", label: "Stock Segment (SEG)" },
  { key: "shipping", label: "Shipping Method" },
  { key: "gsp", label: "GSP" },
  { key: "tpp", label: "TPP" },
  { key: "sku", label: "SKU" },
  { key: "desk", label: "Desk Location" },
  { key: "status", label: "Stock Status" },
];

const FILL_OPTIONS = [
  { value: "ALL", label: "All" },
  { value: "INCOMPLETE", label: "Incomplete" },
  { value: "FULL", label: "Full (QTY ≥ FULL)" },
  { value: "EMPTY", label: "Empty" },
];

function displayOption(value) {
  if (value === "PENDING_REVIEW") {
    return "Pending Review";
  }

  if (value === "ACTIVE") {
    return "Active";
  }

  return String(value);
}

export default function StockFilters({
  values,
  options,
  optionsLoading,
  onChange,
  onApply,
  onReset,
  onRefreshOptions,
  error,
  dirty,
  appliedCount,
}) {
  function handleSubmit(event) {
    event.preventDefault();
    onApply();
  }

  return (
    <Paper
      component="form"
      onSubmit={handleSubmit}
      sx={{ p: 3, mb: 3 }}
    >
      {/* Header */}
      <Stack
        direction={{
          xs: "column",
          sm: "row",
        }}
        justifyContent="space-between"
        alignItems={{
          xs: "flex-start",
          sm: "center",
        }}
        spacing={1}
        sx={{ mb: 2.5 }}
      >
        <Box>
<Typography
  variant="body2"
  color="text.secondary"
  sx={{ fontSize: 12 }}
>

</Typography>
        </Box>

        <Button
          type="button"
          size="small"
          onClick={onRefreshOptions}
          disabled={optionsLoading}
        >
          Refresh Options
        </Button>
      </Stack>

      {/* Search */}
      <TextField
        fullWidth
        size="small"
        label="Search Stock"
        placeholder="Search HU, PO, SKU or description"
        value={values.search}
        onChange={(event) =>
          onChange("search", event.target.value)
        }
        inputProps={{ maxLength: 200 }}
        sx={{ mb: 2.5 }}
      />

      {/* Multi-select fields */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(3, minmax(0, 1fr))",
            xl: "repeat(4, minmax(0, 1fr))",
          },
          gap: 2,
        }}
      >
        {MULTI_FILTERS.map(({ key, label }) => {
          const available = [
            ...new Set([
              ...(options?.[key] || []),
              ...(values[key] || []),
            ]),
          ];

          return (
            <Autocomplete
              key={key}
              multiple
              size="small"
              disableCloseOnSelect
              limitTags={2}
              loading={optionsLoading}
              options={available}
              value={values[key] || []}
              getOptionLabel={displayOption}
              noOptionsText="No available values"
              onChange={(event, selected) =>
                onChange(key, selected)
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={label}
                  placeholder={
                    values[key]?.length
                      ? ""
                      : "All"
                  }
                />
              )}
            />
          );
        })}

        {/* Fill status */}
        <TextField
          select
          fullWidth
          size="small"
          label="Fill Status"
          value={values.fillStatus}
          onChange={(event) =>
            onChange(
              "fillStatus",
              event.target.value
            )
          }
        >
          {FILL_OPTIONS.map((option) => (
            <MenuItem
              key={option.value}
              value={option.value}
            >
              {option.label}
            </MenuItem>
          ))}
        </TextField>

        {/* Minimum quantity */}
        <TextField
          fullWidth
          size="small"
          type="number"
          label="Minimum QTY"
          value={values.minQty}
          inputProps={{
            min: 0,
            step: 1,
            max: 2147483647,
          }}
          onChange={(event) =>
            onChange("minQty", event.target.value)
          }
        />

        {/* Maximum quantity */}
        <TextField
          fullWidth
          size="small"
          type="number"
          label="Maximum QTY"
          value={values.maxQty}
          inputProps={{
            min: 0,
            step: 1,
            max: 2147483647,
          }}
          onChange={(event) =>
            onChange("maxQty", event.target.value)
          }
        />
      </Box>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}

      {dirty && (
        <Typography
          variant="body2"
          color="warning.main"
          sx={{ mt: 2 }}
        >
          Filter changes have not been applied yet.
        </Typography>
      )}

      {/* Filter actions */}
      <Stack
        direction={{
          xs: "column",
          sm: "row",
        }}
        justifyContent="space-between"
        alignItems={{
          xs: "stretch",
          sm: "center",
        }}
        spacing={2}
        sx={{ mt: 3 }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
        >
          {appliedCount} filter categories applied
        </Typography>

        <Stack direction="row" spacing={2}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            onClick={onReset}
          >
            Reset Filters
          </Button>

          <Button
            type="submit"
            variant="contained"
          >
            Apply Filters
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
0