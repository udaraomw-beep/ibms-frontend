import api from "./api.js";

export async function revalidateReviewHU(huNumber) {
  // Keep the barcode as text so all 20 digits are preserved.
  const hu = typeof huNumber === "string" ? huNumber.trim() : "";

  if (!/^\d{20}$/.test(hu)) {
    throw new Error("Select a valid 20-digit HU number.");
  }

  try {
    const response = await api.post(`/hu/revalidate/${hu}`);
    return response.data.data;
  } catch (error) {
    const response = error.response;
    const result = response?.data?.data;

    // A 422 with validation warnings is an expected Review outcome.
    if (
      response?.status === 422 &&
      result?.activated === false &&
      Array.isArray(result.warnings)
    ) {
      return result;
    }

    throw new Error(
      response?.data?.message ||
        error.message ||
        "Could not revalidate this HU.",
    );
  }
}
