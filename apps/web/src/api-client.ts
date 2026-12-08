export type MenuItem = {
  id: string;
  name: string;
  price: number;
  available: boolean;
};
export type Order = {
  id: string;
  sessionId: string;
  sessionLabel?: string;
  createdAt: number;
  items: {
    id: string;
    name: string;
    quantity: number;
    priceSnapshot: number;
    status: string;
  }[];
};
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const init: RequestInit = {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
  };
  if (options.method && options.method !== "GET") {
    const res = await fetch("/api/v1/csrf");
    if (!res.ok) throw new Error("Không thể xác thực yêu cầu");
    const csrf = (await res.json()) as { csrfToken: string };
    init.headers = { ...init.headers, "x-csrf-token": csrf.csrfToken };
  }
  const response = await fetch("/api/v1" + path, init);
  const data = await response.json();
  if (!response.ok) {
    const error = data as { message?: string; code?: string };
    throw new ApiError(
      response.status,
      error.code ?? "UNKNOWN",
      error.message ?? "Có lỗi xảy ra",
    );
  }
  return data as T;
}
export const money = (price: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    price,
  );
