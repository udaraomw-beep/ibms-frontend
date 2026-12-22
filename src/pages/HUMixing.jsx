import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Alert, Box, Button, Typography } from "@mui/material";

import StockSummary from "../components/stock/StockSummary.jsx";
import StockQuickFilters from "../components/stock/StockQuickFilters.jsx";
import StockFilterDrawer from "../components/stock/StockFilterDrawer.jsx";
import MixingQuantityDialog from "../components/stock/MixingQuantityDialog.jsx";
import MixingHistoryDialog from "../components/stock/MixingHistoryDialog.jsx";
import ConfirmPackedDialog from "../components/stock/ConfirmPackedDialog.jsx";
import StockTable from "../components/stock/StockTable.jsx";
import ArchiveEmptyHUsDialog from "../components/stock/ArchiveEmptyHUsDialog.jsx";

import { getStock, getStockFilters } from "../services/stock.service.js";

function createDefaultFilters() {
  return {
    noSto: "",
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

function countFilters(filters) {
  return Object.entries(filters).filter(([key, value]) => {
    if (Array.isArray(value)) return value.length > 0;
    if (key === "fillStatus") return value !== "ALL";

    return value !== "" && value !== null && value !== undefined;
  }).length;
}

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
    Number(filters.minQty) > Number(filters.maxQty)
  ) {
    return "Minimum quantity cannot exceed maximum quantity.";
  }

  if (filters.search.trim().length > 200) {
    return "Search cannot exceed 200 characters.";
  }

  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value) && value.length > 100) {
      return `Select no more than 100 values for ${key}.`;
    }
  }

  return "";
}

export default function HUMixing() {
  const location = useLocation();
  const initialNoSto =
    new URLSearchParams(location.search).get("noSto") === "1";

  return <MixingSheet key={location.search} initialNoSto={initialNoSto} />;
}

function MixingSheet({ initialNoSto }) {
  const initialFilters = () => ({
    ...createDefaultFilters(),
    noSto: initialNoSto ? "1" : "",
  });

  const workspaceRef = useRef(null);
  const [workspaceHeight, setWorkspaceHeight] = useState(
    "calc(100dvh - 112px)",
  );

  const [searchText, setSearchText] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [draftFilters, setDraftFilters] = useState(initialFilters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filterError, setFilterError] = useState("");
  const [quickFilterError, setQuickFilterError] = useState("");

  const [filterOptions, setFilterOptions] = useState({});
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [optionsVersion, setOptionsVersion] = useState(0);

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [stockError, setStockError] = useState("");

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [sortBy, setSortBy] = useState("registeredAt");
  const [sortOrder, setSortOrder] = useState("desc");

  const [showDetails, setShowDetails] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  const [selectedHUs, setSelectedHUs] = useState([]);
  const [archiveHUs, setArchiveHUs] = useState(null);
  const [archiveMessage, setArchiveMessage] = useState("");

  // Prevent selection against the previous page while new rows are loading.
  const stockRequestKey = JSON.stringify([
    appliedFilters,
    page,
    limit,
    sortBy,
    sortOrder,
    refreshVersion,
  ]);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");

  useLayoutEffect(() => {
    function updateWorkspaceHeight() {
      const element = workspaceRef.current;
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const parent = element.parentElement;
      const parentPaddingBottom = parent
        ? parseFloat(window.getComputedStyle(parent).paddingBottom) || 0
        : 0;

      const bottomSpacing = Math.max(parentPaddingBottom, 16);
      const height = Math.floor(
        window.innerHeight - Math.max(rect.top, 0) - bottomSpacing,
      );

      setWorkspaceHeight(`${Math.max(height, 320)}px`);
    }

    updateWorkspaceHeight();
    window.addEventListener("resize", updateWorkspaceHeight);
    return () => window.removeEventListener("resize", updateWorkspaceHeight);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadOptions() {
      setOptionsLoading(true);
      setOptionsError("");

      try {
        const result = await getStockFilters(controller.signal);
        if (!controller.signal.aborted) setFilterOptions(result || {});
      } catch (error) {
        if (!controller.signal.aborted) {
          setOptionsError(
            error.response?.data?.message ||
              "Unable to retrieve filter options.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setOptionsLoading(false);
      }
    }

    loadOptions();
    return () => controller.abort();
  }, [optionsVersion]);

  useEffect(() => {
    const normalizedSearch = searchText.trim();

    if (normalizedSearch === appliedFilters.search) return;

    if (normalizedSearch.length > 200) {
      setQuickFilterError("Search cannot exceed 200 characters.");
      return;
    }

    const timer = setTimeout(
      () => {
        setPage(1);
        setAppliedFilters((previous) => ({
          ...previous,
          search: normalizedSearch,
        }));
        setQuickFilterError("");
      },
      normalizedSearch === "" ? 0 : 300,
    );

    return () => clearTimeout(timer);
  }, [searchText, appliedFilters.search]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadStock() {
      setLoading(true);
      setStockError("");
      setSelectedHUs([]);

      try {
        const result = await getStock(
          { ...appliedFilters, page, limit, sortBy, sortOrder },
          controller.signal,
        );

        if (controller.signal.aborted) return;

        if (
          !Array.isArray(result.data) ||
          !result.summary ||
          !result.pagination
        ) {
          throw new Error("Invalid stock API response.");
        }

        const nextTotal = Number(result.pagination.total);

        if (!Number.isSafeInteger(nextTotal) || nextTotal < 0) {
          throw new Error("Invalid stock record count.");
        }

        const maxPage = Math.max(1, Math.ceil(nextTotal / limit));

        if (page > maxPage) {
          setTotal(nextTotal);
          setRecords([]);
          setSummary(null);
          setPage(maxPage);
          return;
        }

        setRecords(result.data);
        setSummary(result.summary);
        setTotal(nextTotal);
        setLoadedRequestKey(stockRequestKey);
        setLastRefreshed(new Date());
      } catch (error) {
        if (controller.signal.aborted) return;

        setRecords([]);
        setSummary(null);
        setTotal(0);
        setStockError(
          error.response?.data?.message ||
            error.message ||
            "Unable to retrieve active stock.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadStock();
    return () => controller.abort();
  }, [appliedFilters, page, limit, sortBy, sortOrder, stockRequestKey]);

  function commitFilters(nextFilters) {
    const normalized = {
      ...nextFilters,
      search: nextFilters.search.trim(),
    };

    const error = validateFilters(normalized);
    if (error) return error;

    setSelectedHUs([]);
    setPage(1);
    setAppliedFilters(normalized);
    setQuickFilterError("");
    return "";
  }

  function handleQuickFilterChange(field, value) {
    const error = commitFilters({
      ...appliedFilters,
      search: searchText,
      [field]: value,
    });

    if (error) setQuickFilterError(error);
  }

  function handleQuickToggle(field, value) {
    const current = appliedFilters[field] || [];
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];

    handleQuickFilterChange(field, next);
  }

  function handleClearFilters() {
    setSelectedHUs([]);
    setSearchText("");
    setAppliedFilters(createDefaultFilters());
    setDraftFilters(createDefaultFilters());
    setFilterError("");
    setQuickFilterError("");
    setPage(1);
    setSortBy("registeredAt");
    setSortOrder("desc");
  }

  function handleOpenAdvanced() {
    setDraftFilters({ ...appliedFilters, search: searchText });
    setFilterError("");
    setDrawerOpen(true);
  }

  function handleCloseAdvanced() {
    setDrawerOpen(false);
    setFilterError("");
  }

  function handleDraftChange(field, value) {
    setDraftFilters((previous) => ({ ...previous, [field]: value }));
    setFilterError("");
  }

  function handleApplyAdvanced() {
    const error = commitFilters(draftFilters);

    if (error) {
      setFilterError(error);
      return;
    }

    setSearchText(draftFilters.search.trim());
    setFilterError("");
    setDrawerOpen(false);
  }

  function handleResetAdvanced() {
    setDraftFilters(createDefaultFilters());
    setFilterError("");
  }

  function handleSort(column) {
    if (sortBy === column) {
      setSortOrder((previous) => (previous === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }

    setPage(1);
  }

  function handleLimitChange(newLimit) {
    setLimit(newLimit);
    setPage(1);
  }

  function handleRefreshStock() {
    setSelectedHUs([]);
    setRefreshVersion((previous) => previous + 1);
    setOptionsVersion((previous) => previous + 1);
  }

  function handleArchived(count) {
    setArchiveHUs(null);
    setArchiveMessage(`${count} empty HU${count === 1 ? "" : "s"} archived.`);
    handleRefreshStock();
  }

  const appliedCount = countFilters(appliedFilters);
  const dirty = JSON.stringify(draftFilters) !== JSON.stringify(appliedFilters);
  const searchPending = searchText.trim() !== appliedFilters.search;
  const stockLoading =
    loading ||
    searchPending ||
    (!stockError && loadedRequestKey !== stockRequestKey);

  const emptyFilterActive = appliedFilters.fillStatus === "EMPTY";
  const reviewCount = Number(summary?.review_hus || 0);

  function openArchiveDialog() {
    if (!emptyFilterActive || stockLoading || stockError || archiveHUs) return;
    if (selectedHUs.length === 0) return;

    setArchiveMessage("");
    setArchiveHUs([...selectedHUs]);
  }

  const hiddenFilters = [
    appliedFilters.sku.length ? `SKU: ${appliedFilters.sku.join(", ")}` : null,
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
    appliedFilters.minQty !== "" ? `Min QTY: ${appliedFilters.minQty}` : null,
    appliedFilters.maxQty !== "" ? `Max QTY: ${appliedFilters.maxQty}` : null,
  ].filter(Boolean);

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
        overflow: "auto",
      }}
    >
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

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1,
          }}
        >
          <MixingQuantityDialog onSaved={handleRefreshStock} />
          <ConfirmPackedDialog onCompleted={handleRefreshStock} />
          <MixingHistoryDialog />
        </Box>

        <Typography variant="caption" color="text.secondary">
          {lastRefreshed
            ? `Stock refreshed: ${lastRefreshed.toLocaleString("en-GB", {
                timeZone: "Asia/Colombo",
                hour12: false,
              })}`
            : "Active Stock Management"}
        </Typography>
      </Box>

      <StockSummary
        summary={summary}
        loading={stockLoading}
        filtered={appliedCount > 0}
      />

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
        onToggleDetails={() => setShowDetails((previous) => !previous)}
      />

      {(hiddenFilters.length > 0 || emptyFilterActive) && (
        <Box
          sx={{
            px: 0.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            minWidth: 0,
            flexShrink: 0,
          }}
        >
          <Typography
            variant="caption"
            noWrap
            title={hiddenFilters.join(" | ")}
            color="text.secondary"
          >
            Applied: {hiddenFilters.join(" | ")}
          </Typography>

          {emptyFilterActive && (
            <Button
              size="small"
              variant="contained"
              color="warning"
              disabled={
                stockLoading ||
                Boolean(stockError) ||
                selectedHUs.length === 0 ||
                archiveHUs !== null
              }
              onClick={openArchiveDialog}
            >
              Archive selected ({selectedHUs.length})
            </Button>
          )}
        </Box>
      )}

      {archiveMessage && (
        <Alert severity="success" onClose={() => setArchiveMessage("")}>
          {archiveMessage}
        </Alert>
      )}

      {quickFilterError && (
        <Alert
          severity="error"
          onClose={() => setQuickFilterError("")}
          sx={{ py: 0, flexShrink: 0, fontSize: 12 }}
        >
          {quickFilterError}
        </Alert>
      )}

      {optionsError && (
        <Alert
          severity="warning"
          sx={{ py: 0, flexShrink: 0, fontSize: 12 }}
          action={
            <Button
              size="small"
              color="inherit"
              onClick={() => setOptionsVersion((previous) => previous + 1)}
            >
              Retry
            </Button>
          }
        >
          {optionsError}
        </Alert>
      )}

      {stockError && !stockLoading ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={handleRefreshStock}>
              Retry
            </Button>
          }
        >
          {stockError}
        </Alert>
      ) : (
        <StockTable
          onRevalidated={handleRefreshStock}
          key={refreshVersion}
          records={records}
          loading={stockLoading}
          total={total}
          page={page}
          limit={limit}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          onPageChange={setPage}
          onLimitChange={handleLimitChange}
          showDetails={showDetails}
          archiveSelectionEnabled={emptyFilterActive}
          selectedHUs={selectedHUs}
          onSelectedHUsChange={setSelectedHUs}
        />
      )}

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
          Mixing: Same Brand + SEG + Shipping + GSP. Estimated target: 85%–120%.
        </Typography>

        {!stockLoading && reviewCount > 0 && (
          <Typography
            variant="caption"
            sx={{ color: "#D97706", fontSize: 11, fontWeight: 600 }}
          >
            {reviewCount} HUs require review before mixing.
          </Typography>
        )}
      </Box>

      <StockFilterDrawer
        open={drawerOpen}
        onClose={handleCloseAdvanced}
        values={draftFilters}
        options={filterOptions}
        optionsLoading={optionsLoading}
        onChange={handleDraftChange}
        onApply={handleApplyAdvanced}
        onReset={handleResetAdvanced}
        onRefreshOptions={() => setOptionsVersion((previous) => previous + 1)}
        error={filterError}
        dirty={dirty}
        appliedCount={appliedCount}
      />

      {archiveHUs !== null && (
        <ArchiveEmptyHUsDialog
          selectedHUs={archiveHUs}
          onClose={() => setArchiveHUs(null)}
          onArchived={handleArchived}
        />
      )}
    </Box>
  );
}
