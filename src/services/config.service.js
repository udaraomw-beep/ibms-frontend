import api from "./api.js";

export async function getFeatures() {
  const response = await api.get("/config/features");

  return response.data.data;
}