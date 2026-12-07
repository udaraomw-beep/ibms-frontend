
import api from "./api.js";

// =========================================
// 1. GET FILTERED ACTIVE STOCK
// =========================================

export async function getStock(
  filters = {},
  signal
) {
  const params = new URLSearchParams();

  // Build multi-select query parameters
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) {
      value.forEach((item) => {
        params.append(key, String(item));
      });

    } else if (
      value !== null &&
      value !== undefined &&
      value !== ""
    ) {
      params.append(key, String(value));
    }
  }

  const response = await api.get("/stock", {
    params,
    signal,
  });

  return response.data;
}

// =========================================
// 2. GET AVAILABLE FILTER VALUES
// =========================================

export async function getStockFilters(signal) {
  const response = await api.get(
    "/stock/filters",
    { signal }
  );

  return response.data.data;
}

// =========================================
// 3. GET OVERALL STOCK SUMMARY
// =========================================

export async function getStockSummary(signal) {
  const response = await api.get(
    "/stock/summary",
    { signal }
  );

  return response.data.data;
}
