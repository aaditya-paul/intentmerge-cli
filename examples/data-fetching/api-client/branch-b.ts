// Branch B: also changed base URL to internal staging and added retry logic
const BASE_URL = "https://internal-api.staging.example.com/v1";

export async function apiClient<T>(
  endpoint: string,
  options?: RequestInit,
  retries = 3,
): Promise<T> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    if (res.ok) return res.json();
    if (res.status >= 500 && attempt < retries - 1) continue;
    throw new Error(`API error: ${res.status}`);
  }
  throw new Error("Max retries exceeded");
}
