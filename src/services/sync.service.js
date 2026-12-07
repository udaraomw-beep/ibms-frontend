
import api from "./api.js";

// Get synchronization status
export async function getSyncStatus() {
  const response = await api.get("/sync/status");

  return response.data;
}

// Synchronize all five Excel files
export async function syncAllFiles() {
  const response = await api.post(
    "/sync/all",
    {},
    { timeout: 300000 }
  );

  return response.data;
}

// Synchronize an individual Excel file
export async function syncSingleFile(source) {
  const response = await api.post(
    `/sync/${encodeURIComponent(source)}`,
    {},
    { timeout: 300000 }
  );

  return response.data;
}
