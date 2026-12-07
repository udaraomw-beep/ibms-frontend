
import {
  Drawer,
  Box,
  Typography,
  Button,
  Stack,
  Divider,
} from "@mui/material";

import StockFilters from "./StockFilters.jsx";

export default function StockFilterDrawer({
  open,
  onClose,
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
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      sx={{
        // Keep drawer above the main AppBar
        zIndex: (theme) =>
          Math.max(
            theme.zIndex.appBar,
            theme.zIndex.drawer,
            theme.zIndex.modal
          ) + 1,

        "& .MuiDrawer-paper": {
          width: {
            xs: "100%",
            sm: "460px",
          },

          maxWidth: "100vw",
          boxSizing: "border-box",

          height: "100dvh",

          display: "flex",
          flexDirection: "column",

          backgroundColor: "#F3F6FA",

          overflow: "hidden",
        },
      }}
    >
      {/* DRAWER HEADER */}

      <Box
        sx={{
          px: 2.5,
          py: 2,

          backgroundColor: "#173B59",
          color: "#FFFFFF",

          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
        >
          <Box>
            <Typography
              variant="h6"
              fontWeight={600}
            >
              Advanced Filters
            </Typography>

            <Typography
              variant="caption"
              sx={{ opacity: 0.85 }}
            >
              HU-Mixing stock selection
            </Typography>
          </Box>

          <Button
            color="inherit"
            size="small"
            onClick={onClose}
            sx={{
              textTransform: "none",
              minWidth: 60,
              border: "1px solid rgba(255,255,255,0.4)",
            }}
          >
            Close ×
          </Button>
        </Stack>
      </Box>

      <Divider />

      {/* SCROLLABLE FILTER CONTENT */}

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          p: 1.5,

          "& > .MuiPaper-root": {
            boxShadow: "none",
            borderRadius: 1,
            p: 2,
            mb: 0,
          },

          // Keep filters in two columns
          // regardless of monitor width
          "& .MuiBox-root": {
            "&[class*='MuiBox-root']": {
              minWidth: 0,
            },
          },

          "& form > .MuiBox-root": {
            gridTemplateColumns:
              "repeat(2, minmax(0, 1fr))",
          },
        }}
      >
        <StockFilters
          values={values}
          options={options}
          optionsLoading={optionsLoading}

          onChange={onChange}
          onApply={onApply}
          onReset={onReset}
          onRefreshOptions={onRefreshOptions}

          error={error}
          dirty={dirty}
          appliedCount={appliedCount}
        />
      </Box>
    </Drawer>
  );
}
