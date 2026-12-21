/**
 * Mutator for the generated client (FE-FOUND-012, orval): every generated call goes through the
 * shared Axios instance, so cookies, refresh, request id, CSRF and `X-Organization-ID` apply.
 * Schema paths carry `/api/v1`; the instance's base URL already ends with it.
 */
import type { AxiosRequestConfig } from "axios";
import { api } from "@/lib/api";

const PREFIX = /^\/api\/v1(?=\/)/;

export function apiRequest<T>(config: AxiosRequestConfig, options?: AxiosRequestConfig): Promise<T> {
  return api.request<T>({ ...config, ...options, url: config.url?.replace(PREFIX, "") }).then((r) => r.data);
}

export type ErrorType<E> = import("./errors").ApiError & { data?: E };
export type BodyType<B> = B;
