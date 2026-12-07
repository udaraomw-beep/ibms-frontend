import api from "./api.js";

export async function validateDeskLocation(qrValue) {
  const response = await api.post(
    "/locations/validate",
    { qrValue }
  );

  return response.data.data;
}

export async function getActiveLocations() {
  const response = await api.get("/locations");

  return response.data.data;
}