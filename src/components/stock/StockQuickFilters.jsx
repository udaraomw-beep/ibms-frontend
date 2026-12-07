
import {
  Paper,
  Box,
  Button,
  TextField,
  FormControl,
  Select,
  MenuItem,
  Checkbox,
  ListItemText,
  Tooltip,
  InputAdornment,
  IconButton,
} from "@mui/material";

// =========================================
// COMPACT MULTI-SELECT CONTROL
// =========================================

function QuickSelect({
  label,
  values = [],
  options = [],
  onChange,
  minWidth = 120,
}) {
  const available = [
    ...new Set([...options, ...values]),
  ];

  return (
    <FormControl
      size="small"
      sx={{
        minWidth,
        maxWidth: 210,
      }}
    >
      <Select
        multiple
        displayEmpty
        value={values}
        inputProps={{
          "aria-label": label,
        }}
        onChange={(event) => {
          const selected = event.target.value;

          onChange(
            typeof selected === "string"
              ? selected.split(",")
              : selected
          );
        }}
        renderValue={(selected) => {
          if (selected.length === 0) {
            return `${label}: All`;
          }

          if (selected.length === 1) {
            const value =
              selected[0] === "PENDING_REVIEW"
                ? "Review"
                : selected[0];

            return `${label}: ${value}`;
          }

          return `${label}: ${selected.length} selected`;
        }}
        MenuProps={{
          PaperProps: {
            sx: {
              maxHeight: 320,
            },
          },
        }}
        sx={{
          height: 32,
          fontSize: 12,
          borderRadius: 1,
          backgroundColor: "#FFFFFF",
        }}
      >
        {/* Clear this specific filter */}

        <MenuItem
          dense
          onClick={(event) => {
            event.stopPropagation();
            onChange([]);
          }}
        >
          <ListItemText
            primary="Clear selection"
            primaryTypographyProps={{
              fontSize: 12,
              fontWeight: 600,
              color: "primary.main",
            }}
          />
        </MenuItem>

        {/* Available filter values */}

        {available.map((option) => (
          <MenuItem
            key={option}
            value={option}
            dense
          >
            <Checkbox
              size="small"
              checked={values.includes(option)}
            />

            <ListItemText
              primary={
                option === "PENDING_REVIEW"
                  ? "Pending Review"
                  : option
              }
            />
          </MenuItem>
        ))}

        {available.length === 0 && (
          <MenuItem disabled>
            No available values
          </MenuItem>
        )}
      </Select>
    </FormControl>
  );
}

// =========================================
// MAIN QUICK FILTER TOOLBAR
// =========================================

export default function StockQuickFilters({
  search,
  onSearchChange,

  filters,
  options,

  onFilterChange,
  onQuickToggle,
  onClear,
  onRefresh,
  onOpenAdvanced,

  loading,
  appliedCount,

  showDetails,
  onToggleDetails,
}) {
  // =====================================
  // QUICK FILTER BUTTONS
  // =====================================

  const quickButtons = [
    {
      label: "All",

      active:
        appliedCount === 0 &&
        !search.trim(),

      action: onClear,
    },

    {
      label: "Mergeable",

      disabled: true,

      tooltip:
        "Available after mergeable calculation is implemented.",
    },

    {
      label: "AIR",

      active:
        filters.shipping.includes("AIR"),

      action: () =>
        onQuickToggle("shipping", "AIR"),
    },

    {
      label: "SEA",

      active:
        filters.shipping.includes("SEA"),

      action: () =>
        onQuickToggle("shipping", "SEA"),
    },

    {
      label: "BRS",

      active:
        filters.segment.includes("BRS"),

      action: () =>
        onQuickToggle("segment", "BRS"),
    },

    {
      label: "NO STO",

      disabled: true,

      tooltip:
        "Available after confirmed surplus classification is implemented.",
    },
  ];

  // =====================================
  // COMMON BUTTON STYLES
  // =====================================

  const buttonStyle = {
    minHeight: 32,
    minWidth: 48,

    px: 1.5,
    py: 0.4,

    fontSize: 12,
    fontWeight: 600,

    textTransform: "none",
    borderRadius: 1,
    whiteSpace: "nowrap",
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.2,
        flexShrink: 0,
        borderRadius: 1,
      }}
    >
      {/* =================================
          ROW 1: LIVE SEARCH AND ACTIONS
          ================================= */}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
          mb: 1,
        }}
      >
        {/* AUTOMATIC LIVE SEARCH */}

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flex: "1 1 280px",
            maxWidth: 570,
          }}
        >
          <TextField
            fullWidth
            size="small"

            placeholder="Search HU, PO, SKU or description..."

            value={search}

            onChange={(event) =>
              onSearchChange(event.target.value)
            }

            autoComplete="off"

            inputProps={{
              maxLength: 200,
              "aria-label": "Search stock",
            }}

            InputProps={{
              endAdornment: search ? (
                <InputAdornment position="end">
                  <Tooltip title="Clear search">
                    <IconButton
                      size="small"
                      aria-label="Clear search"
                      onClick={() =>
                        onSearchChange("")
                      }
                      edge="end"
                      sx={{
                        fontSize: 20,
                        width: 26,
                        height: 26,
                      }}
                    >
                      ×
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ) : null,
            }}

            sx={{
              "& .MuiOutlinedInput-root": {
                height: 34,
                fontSize: 12,
                borderRadius: 1,
                backgroundColor: "#F8FAFC",
              },
            }}
          />
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        {/* REFRESH STOCK */}

        <Button
          variant="outlined"
          disabled={loading}
          onClick={onRefresh}
          sx={buttonStyle}
        >
          Refresh
        </Button>

        {/* TOGGLE TABLE COLUMNS */}

        <Button
          variant="outlined"
          onClick={onToggleDetails}
          sx={buttonStyle}
        >
          {showDetails
            ? "Compact Columns"
            : "More Columns"}
        </Button>

        {/* FUTURE QUANTITY EDITING */}

        <Tooltip title="Quantity editing is not enabled yet">
          <span>
            <Button
              variant="outlined"
              disabled
              sx={buttonStyle}
            >
              Edit Selected
            </Button>
          </span>
        </Tooltip>

        {/* ADVANCED FILTER DRAWER */}

        <Button
          variant="contained"
          disableElevation
          onClick={onOpenAdvanced}
          sx={buttonStyle}
        >
          Advanced Filters

          {appliedCount > 0
            ? ` (${appliedCount})`
            : ""}
        </Button>
      </Box>

      {/* =================================
          ROW 2: QUICK FILTERS
          ================================= */}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.7,
        }}
      >
        {/* QUICK FILTER BUTTONS */}

        {quickButtons.map((item) => (
          <Tooltip
            key={item.label}
            title={item.tooltip || ""}
          >
            <span>
              <Button
                disableElevation

                variant={
                  item.active
                    ? "contained"
                    : "outlined"
                }

                color="primary"
                disabled={item.disabled}
                onClick={item.action}

                aria-pressed={
                  item.disabled
                    ? undefined
                    : Boolean(item.active)
                }

                sx={{
                  ...buttonStyle,

                  ...(item.active
                    ? {
                        backgroundColor:
                          "#2563EB",

                        "&:hover": {
                          backgroundColor:
                            "#1D4ED8",
                        },
                      }
                    : {
                        borderColor: "#CBD5E1",
                        color: "#173B59",
                      }),
                }}
              >
                {item.label}
              </Button>
            </span>
          </Tooltip>
        ))}

        {/* BRAND FILTER */}

        <QuickSelect
          label="Brand"
          values={filters.brand}
          options={options.brand || []}
          onChange={(value) =>
            onFilterChange("brand", value)
          }
        />

        {/* GSP FILTER */}

        <QuickSelect
          label="GSP"
          values={filters.gsp}
          options={options.gsp || []}
          onChange={(value) =>
            onFilterChange("gsp", value)
          }
          minWidth={105}
        />

        {/* TPP FILTER */}

        <QuickSelect
          label="TPP"
          values={filters.tpp}
          options={options.tpp || []}
          onChange={(value) =>
            onFilterChange("tpp", value)
          }
          minWidth={105}
        />

        {/* STOCK STATUS FILTER */}

        <QuickSelect
          label="Status"
          values={filters.status}
          options={options.status || []}
          onChange={(value) =>
            onFilterChange("status", value)
          }
          minWidth={115}
        />

        <Box sx={{ flexGrow: 1 }} />

        {/* CLEAR ALL FILTERS */}

        <Button
          onClick={onClear}
          variant="text"
          sx={buttonStyle}
        >
          Clear Filters
        </Button>
      </Box>
    </Paper>
  );
}
