const API_URL = "";

export async function fetchApi(endpoint: string, options: RequestInit = {}) {
  const url = `${API_URL}${endpoint}`;
  
  try {
    const res = await fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const contentType = res.headers.get("content-type");
    const isJson = contentType && contentType.includes("application/json");
    const data = isJson ? await res.json() : null;

    if (!res.ok) {
      throw new Error(data?.error || "An error occurred");
    }

    return data;
  } catch (error: any) {
    console.error("API Error:", endpoint, error);
    throw error;
  }
}

export const authApi = {
  login: (data: any) => fetchApi("/api/auth/login", { method: "POST", body: JSON.stringify(data), credentials: "include" }),
  register: (data: any) => fetchApi("/api/auth/register", { method: "POST", body: JSON.stringify(data), credentials: "include" }),
  logout: () => fetchApi("/api/auth/logout", { method: "POST", credentials: "include" }),
  me: () => fetchApi("/api/auth/me", { credentials: "include" }),
};

export const financeApi = {
  getSummary: () => fetchApi("/api/transactions/summary", { credentials: "include" }),
  getTransactions: () => fetchApi("/api/transactions", { credentials: "include" }),
  importCsv: (formData: FormData) => fetchApi("/api/transactions/import", {
    method: "POST",
    body: formData,
    credentials: "include",
    headers: {
      // Don't set Content-Type here, let browser set it with boundary for FormData
      "Content-Type": undefined as any
    }
  }),
};

export const chatApi = {
  sendMessage: (message: string, sessionId?: string) => 
    fetchApi("/api/chat/message", { method: "POST", body: JSON.stringify({ message, sessionId }), credentials: "include" }),
  getHistory: (sessionId: string) => 
    fetchApi(`/api/chat/history/${sessionId}`, { credentials: "include" }),
};
