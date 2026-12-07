
import api from "./api.js";

// =========================================
// 1. SINGLE HU REGISTRATION
// =========================================

export async function registerHU(hu, deskQR = null) {
  const body = { hu };

  if (deskQR) {
    body.deskQR = deskQR;
  }

  const response = await api.post(
    "/hu-in/register",
    body
  );

  return response.data;
}

// =========================================
// 2. BULK HU REGISTRATION
// =========================================

export async function registerBulkHUs(
  hus,
  deskQR = null
) {
  const body = { hus };

  if (deskQR) {
    body.deskQR = deskQR;
  }

  const response = await api.post(
    "/hu-in/register-bulk",
    body,
    {
      timeout: 300000,
    }
  );

  return response.data;
}

// =========================================
// 3. HU-IN HISTORY
// =========================================

export async function getHUInHistory(
  page = 1,
  limit = 50
) {
  const response = await api.get(
    "/hu-in/history",
    {
      params: {
        page,
        limit,
      },
    }
  );

  return response.data;
}

// =========================================
// 4. COMBINED HU LOOKUP
// =========================================

export async function lookupHU(hu) {
  const response = await api.get(
    `/hu/lookup/${encodeURIComponent(hu)}`
  );

  return response.data.data;
}
