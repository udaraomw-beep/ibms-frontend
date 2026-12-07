
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";

import {
  Box,
  Typography,
  Button,
  Alert,
} from "@mui/material";

// Stock components
import StockSummary from "../components/stock/StockSummary.jsx";
import StockQuickFilters from "../components/stock/StockQuickFilters.jsx";
import StockFilterDrawer from "../components/stock/StockFilterDrawer.jsx";
import StockTable from "../components/stock/StockTable.jsx";

// Existing stock APIs
import {
  getStock,
  getStockFilters,
} from "../services/stock.service.js";

// =========================================
// DEFAULT FILTERS
// =========================================

function createDefaultFilters() {
  return {
    search: "",
    brand: [],
    segment: [],
    shipping: [],
    gsp: [],
    tpp: [],
    sku: [],
    desk: [],
    status: [],
    fillStatus: "ALL",
    minQty: "",
    maxQty: "",
  };
}

// =========================================
// COUNT APPLIED FILTERS
// =========================================

function countFilters(filters) {
  return Object.entries(filters).filter(
    ([key, value]) => {
      if (Array.isArray(value)) {
        return value.length > 0;
      }

      if (key === "fillStatus") {
        return value !== "ALL";
      }

      return (
        value !== "" &&
        value !== null &&
        value !== undefined
      );
    }
  ).length;
}

// =========================================
// VALIDATE FILTERS
// =========================================

function validateFilters(filters) {
  for (const key of ["minQty", "maxQty"]) {
    const value = filters[key];

    if (value === "") continue;

    const number = Number(value);

    if (
      !/^\d+$/.test(String(value)) ||
      !Number.isSafeInteger(number) ||
      number < 0 ||
      number > 2147483647
    ) {
      return "Quantity filters must be non-negative whole numbers.";
    }
  }

  if (
    filters.minQty !== "" &&
    filters.maxQty !== "" &&
    Number(filters.minQty) >
      Number(filters.maxQty)
  ) {
    return "Minimum quantity cannot exceed maximum quantity.";
  }

  if (filters.search.trim().length > 200) {
    return "Search cannot exceed 200 characters.";
  }

  for (const [key, value] of Object.entries(filters)) {
    if (
      Array.isArray(value) &&
      value.length > 100
    ) {
      return `Select no more than 100 values for ${key}.`;
    }
  }

  return "";
}

// =========================================
// MAIN HU-MIXING PAGE
// =========================================

export default function HUMixing() {
  // =====================================
  // PAGE SIZE
  // =====================================

  const workspaceRef = useRef(null);

  const [workspaceHeight, setWorkspaceHeight] =
    useState("calc(100dvh - 112px)");

  // =====================================
  // SEARCH AND FILTER STATE
  // =====================================

  const [searchText, setSearchText] =
    useState("");

  const [appliedFilters, setAppliedFilters] =
    useState(createDefaultFilters);

  const [draftFilters, setDraftFilters] =
    useState(createDefaultFilters);

  const [drawerOpen, setDrawerOpen] =
    useState(false);

  const [filterError, setFilterError] =
    useState("");

  const [quickFilterError, setQuickFilterError] =
    useState("");

  // =====================================
  // FILTER OPTIONS
  // =====================================

  const [filterOptions, setFilterOptions] =
    useState({});

  const [optionsLoading, setOptionsLoading] =
    useState(true);

  const [optionsError, setOptionsError] =
    useState("");

  const [optionsVersion, setOptionsVersion] =
    useState(0);

  // =====================================
  // STOCK DATA
  // =====================================

  const [records, setRecords] =
    useState([]);

  const [summary, setSummary] =
    useState(null);

  const [total, setTotal] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [stockError, setStockError] =
    useState("");

  // =====================================
  // SORTING AND PAGINATION
  // =====================================

  const [page, setPage] =
    useState(1);

  const [limit, setLimit] =
    useState(50);

  const [sortBy, setSortBy] =
    useState("registeredAt");

  const [sortOrder, setSortOrder] =
    useState("desc");

  // =====================================
  // DISPLAY SETTINGS
  // =====================================

  const [showDetails, setShowDetails] =
    useState(false);

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [lastRefreshed, setLastRefreshed] =
    useState(null);

  // =====================================
  // 1. FIT WORKSPACE TO SCREEN HEIGHT
  // =====================================

  useLayoutEffect(() => {
    function updateWorkspaceHeight() {
      const element = workspaceRef.current;

      if (!element) return;

      const rect = element.getBoundingClientRect();

      const parent = element.parentElement;

      const parentPaddingBottom = parent
        ? parseFloat(
            window.getComputedStyle(parent)
              .paddingBottom
          ) || 0
        : 0;

      const bottomSpacing = Math.max(
        parentPaddingBottom,
        16
      );

      const height = Math.floor(
        window.innerHeight -
        Math.max(rect.top, 0) -
        bottomSpacing
      );

      setWorkspaceHeight(
        `${Math.max(height, 320)}px`
      );
    }

    updateWorkspaceHeight();

    window.addEventListener(
      "resize",
      updateWorkspaceHeight
    );

    return () => {
      window.removeEventListener(
        "resize",
        updateWorkspaceHeight
      );
    };
  }, []);

  // =====================================
  // 2. LOAD AVAILABLE FILTER OPTIONS
  // =====================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadOptions() {
      setOptionsLoading(true);
      setOptionsError("");

      try {
        const result = await getStockFilters(
          controller.signal
        );

        if (controller.signal.aborted) return;

        setFilterOptions(result || {});

      } catch (error) {
        if (controller.signal.aborted) return;

        setOptionsError(
          error.response?.data?.message ||
          "Unable to retrieve filter options."
        );

      } finally {
        if (!controller.signal.aborted) {
          setOptionsLoading(false);
        }
      }
    }

    loadOptions();

    return () => controller.abort();

  }, [optionsVersion]);

  // =====================================
  // 3. AUTOMATIC LIVE SEARCH
  // =====================================

  useEffect(() => {
    const normalizedSearch =
      searchText.trim();

    // Avoid unnecessary API requests
    if (
      normalizedSearch === appliedFilters.search
    ) {
      return;
    }

    // Validate search length
    if (normalizedSearch.length > 200) {
      setQuickFilterError(
        "Search cannot exceed 200 characters."
      );

      return;
    }

    // Search after 300ms of inactivity.
    // Clear search without the debounce delay.
    const timer = setTimeout(() => {
      setPage(1);

      setAppliedFilters((previous) => ({
        ...previous,
        search: normalizedSearch,
      }));

      setQuickFilterError("");

    }, normalizedSearch === "" ? 0 : 300);

    // Cancel previous search timer
    // when the employee continues typing
    return () => clearTimeout(timer);

  }, [searchText, appliedFilters.search]);

  // =====================================
  // 4. LOAD ACTIVE STOCK
  // =====================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadStock() {
      setLoading(true);
      setStockError("");

      // Keep previous results visible while
      // the new search or filter is loading.

      try {
        const result = await getStock(
          {
            ...appliedFilters,
            page,
            limit,
            sortBy,
            sortOrder,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        if (
          !Array.isArray(result.data) ||
          !result.summary ||
          !result.pagination
        ) {
          throw new Error(
            "Invalid stock API response."
          );
        }

        const nextTotal = Number(
          result.pagination.total
        );

        if (
          !Number.isSafeInteger(nextTotal) ||
          nextTotal < 0
        ) {
          throw new Error(
            "Invalid stock record count."
          );
        }

        const maxPage = Math.max(
          1,
          Math.ceil(nextTotal / limit)
        );

        // Correct page if the number
        // of matching records decreases
        if (page > maxPage) {
          setTotal(nextTotal);
          setRecords([]);
          setSummary(null);
          setPage(maxPage);
          return;
        }

        setTotal(nextTotal);
        setRecords(result.data);
        setSummary(result.summary);
        setLastRefreshed(new Date());

      } catch (error) {
        if (controller.signal.aborted) return;

        setRecords([]);
        setSummary(null);
        setTotal(0);

        setStockError(
          error.response?.data?.message ||
          error.message ||
          "Unable to retrieve active stock."
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadStock();

    return () => controller.abort();

  }, [
    appliedFilters,
    page,
    limit,
    sortBy,
    sortOrder,
    refreshVersion,
  ]);

  // =====================================
  // 5. APPLY FILTERS
  // =====================================

  function commitFilters(nextFilters) {
    const normalized = {
      ...nextFilters,
      search: nextFilters.search.trim(),
    };

    const error = validateFilters(normalized);

    if (error) {
      return error;
    }

    setPage(1);
    setAppliedFilters(normalized);
    setQuickFilterError("");

    return "";
  }

  // =====================================
  // 6. QUICK DROPDOWN FILTERS
  // =====================================

  function handleQuickFilterChange(field, value) {
    const error = commitFilters({
      ...appliedFilters,
      search: searchText,
      [field]: value,
    });

    if (error) {
      setQuickFilterError(error);
    }
  }

  // =====================================
  // 7. QUICK FILTER BUTTONS
  // =====================================

  function handleQuickToggle(field, value) {
    const current =
      appliedFilters[field] || [];

    const next = current.includes(value)
      ? current.filter(
          (item) => item !== value
        )
      : [...current, value];

    handleQuickFilterChange(field, next);
  }

  // =====================================
  // 8. CLEAR ALL FILTERS
  // =====================================

  function handleClearFilters() {
    setSearchText("");

    setAppliedFilters(
      createDefaultFilters()
    );

    setDraftFilters(
      createDefaultFilters()
    );

    setFilterError("");
    setQuickFilterError("");

    setPage(1);

    setSortBy("registeredAt");
    setSortOrder("desc");
  }

  // =====================================
  // 9. OPEN ADVANCED FILTER DRAWER
  // =====================================

  function handleOpenAdvanced() {
    // Start with the currently applied
    // filters and current search text

    setDraftFilters({
      ...appliedFilters,
      search: searchText,
    });

    setFilterError("");
    setDrawerOpen(true);
  }

  function handleCloseAdvanced() {
    // Unapplied changes are discarded
    // when the drawer is closed.

    setDrawerOpen(false);
    setFilterError("");
  }

  // =====================================
  // 10. UPDATE ADVANCED FILTER DRAFT
  // =====================================

  function handleDraftChange(field, value) {
    setDraftFilters((previous) => ({
      ...previous,
      [field]: value,
    }));

    setFilterError("");
  }

  // =====================================
  // 11. APPLY ADVANCED FILTERS
  // =====================================

  function handleApplyAdvanced() {
    const error = commitFilters(
      draftFilters
    );

    if (error) {
      setFilterError(error);
      return;
    }

    setSearchText(
      draftFilters.search.trim()
    );

    setFilterError("");
    setDrawerOpen(false);
  }

  // =====================================
  // 12. RESET ADVANCED FILTER DRAFT
  // =====================================

  function handleResetAdvanced() {
    // Reset selections inside the drawer.
    // Apply Filters confirms the reset.

    setDraftFilters(
      createDefaultFilters()
    );

    setFilterError("");
  }

  // =====================================
  // 13. TABLE SORTING
  // =====================================

  function handleSort(column) {
    if (sortBy === column) {
      setSortOrder((previous) =>
        previous === "asc" ? "desc" : "asc"
      );

    } else {
      setSortBy(column);
      setSortOrder("asc");
    }

    setPage(1);
  }

  // =====================================
  // 14. PAGINATION
  // =====================================

  function handlePageChange(newPage) {
    setPage(newPage);
  }

  function handleLimitChange(newLimit) {
    setLimit(newLimit);
    setPage(1);
  }

  // =====================================
  // 15. REFRESH STOCK
  // =====================================

  function handleRefreshStock() {
    setRefreshVersion(
      (previous) => previous + 1
    );

    setOptionsVersion(
      (previous) => previous + 1
    );
  }

  function handleRefreshOptions() {
    setOptionsVersion(
      (previous) => previous + 1
    );
  }

  // =====================================
  // DERIVED VALUES
  // =====================================

  const appliedCount =
    countFilters(appliedFilters);

  const dirty =
    JSON.stringify(draftFilters) !==
    JSON.stringify(appliedFilters);

  const searchPending =
    searchText.trim() !== appliedFilters.search;

  // Summarize filters that are not directly
  // visible in the quick toolbar.

  const hiddenFilters = [
    appliedFilters.sku.length
      ? `SKU: ${appliedFilters.sku.join(", ")}`
      : null,

    appliedFilters.desk.length
      ? `Desk: ${appliedFilters.desk.join(", ")}`
      : null,

    appliedFilters.segment.length
      ? `SEG: ${appliedFilters.segment.join(", ")}`
      : null,

    appliedFilters.shipping.length
      ? `Ship: ${appliedFilters.shipping.join(", ")}`
      : null,

    appliedFilters.fillStatus !== "ALL"
      ? `Fill: ${appliedFilters.fillStatus}`
      : null,

    appliedFilters.minQty !== ""
      ? `Min QTY: ${appliedFilters.minQty}`
      : null,

    appliedFilters.maxQty !== ""
      ? `Max QTY: ${appliedFilters.maxQty}`
      : null,
  ].filter(Boolean);

  const reviewCount = Number(
    summary?.review_hus || 0
  );

  const stockLoading =
    loading || searchPending;

  // =====================================
  // MAIN COMPACT WORKSPACE
  // =====================================

  return (
    <Box
      ref={workspaceRef}
      sx={{
        display: "flex",
        flexDirection: "column",

        width: "100%",
        minWidth: 0,

        height: workspaceHeight,
        minHeight: 320,

        gap: 1,

        // Desktop: table handles scrolling.
        // Small screens: workspace can scroll.
        overflow: "auto",
      }}
    >
      {/* =================================
          COMPACT PAGE HEADER
          ================================= */}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          columnGap: 2,
          rowGap: 0.5,
          flexShrink: 0,
          px: 0.3,
        }}
      >
        <Typography
          sx={{
            fontSize: 21,
            fontWeight: 700,
            color: "#173B59",
            lineHeight: 1.4,
          }}
        >
          HU-Mixing
        </Typography>

        <Typography
          variant="caption"
          color="text.secondary"
        >
          {lastRefreshed
            ? `Stock refreshed: ${lastRefreshed.toLocaleString(
                "en-GB",
                {
                  timeZone: "Asia/Colombo",
                  hour12: false,
                }
              )}`
            : "Active Stock Management"}
        </Typography>
      </Box>

      {/* =================================
          COMPACT STATISTICS
          ================================= */}

      <StockSummary
        summary={summary}
        loading={stockLoading}
        filtered={appliedCount > 0}
      />

      {/* =================================
          QUICK FILTERS AND LIVE SEARCH
          ================================= */}

      <StockQuickFilters
        search={searchText}
        onSearchChange={setSearchText}

        filters={appliedFilters}
        options={filterOptions}

        onFilterChange={handleQuickFilterChange}
        onQuickToggle={handleQuickToggle}
        onClear={handleClearFilters}
        onRefresh={handleRefreshStock}

        onOpenAdvanced={handleOpenAdvanced}

        loading={stockLoading}
        appliedCount={appliedCount}

        showDetails={showDetails}
        onToggleDetails={() =>
          setShowDetails((previous) => !previous)
        }
      />

      {/* =================================
          ACTIVE ADVANCED FILTER INDICATOR
          ================================= */}

      {hiddenFilters.length > 0 && (
        <Box
          sx={{
            px: 0.5,
            minWidth: 0,
            flexShrink: 0,
          }}
        >
          <Typography
            variant="caption"
            noWrap
            component="div"
            title={hiddenFilters.join(" | ")}
            color="text.secondary"
          >
            Applied: {hiddenFilters.join(" | ")}
          </Typography>
        </Box>
      )}

      {/* =================================
          QUICK FILTER ERRORS
          ================================= */}

      {quickFilterError && (
        <Alert
          severity="error"
          onClose={() => setQuickFilterError("")}
          sx={{
            py: 0,
            flexShrink: 0,
            fontSize: 12,
          }}
        >
          {quickFilterError}
        </Alert>
      )}

      {/* =================================
          FILTER OPTIONS ERROR
          ================================= */}

      {optionsError && (
        <Alert
          severity="warning"
          sx={{
            py: 0,
            flexShrink: 0,
            fontSize: 12,
          }}
          action={
            <Button
              size="small"
              color="inherit"
              onClick={handleRefreshOptions}
            >
              Retry
            </Button>
          }
        >
          {optionsError}
        </Alert>
      )}

      {/* =================================
          FULL-HEIGHT STOCK TABLE
          ================================= */}

      {stockError && !stockLoading ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={handleRefreshStock}
            >
              Retry
            </Button>
          }
        >
          {stockError}
        </Alert>
      ) : (
        <StockTable
          records={records}
          loading={stockLoading}
          total={total}
          page={page}
          limit={limit}

          sortBy={sortBy}
          sortOrder={sortOrder}

          onSort={handleSort}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}

          showDetails={showDetails}
        />
      )}

      {/* =================================
          COMPACT FOOTER INFORMATION
          ================================= */}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 0.5,
          px: 0.5,
          flexShrink: 0,
        }}
      >
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontSize: 10.5 }}
        >
          Mixing: Same Brand + SEG + Shipping + GSP.
          Estimated target: 85%–120%.
        </Typography>

        {!stockLoading && reviewCount > 0 && (
          <Typography
            variant="caption"
            sx={{
              color: "#D97706",
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            {reviewCount} HUs require review before mixing.
          </Typography>
        )}
      </Box>

      {/* =================================
          RIGHT-SIDE ADVANCED FILTER DRAWER
          ================================= */}

      <StockFilterDrawer
        open={drawerOpen}
        onClose={handleCloseAdvanced}

        values={draftFilters}
        options={filterOptions}
        optionsLoading={optionsLoading}

        onChange={handleDraftChange}
        onApply={handleApplyAdvanced}
        onReset={handleResetAdvanced}

        onRefreshOptions={handleRefreshOptions}

        error={filterError}
        dirty={dirty}
        appliedCount={appliedCount}
      />
    </Box>
  );
}
