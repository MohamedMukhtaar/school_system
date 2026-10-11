// services/BaseApi.ts
import { IApiResponse, IQueryParams } from "../types";
import axiosInstance from "../utils/axios";

type ID = number | string;

export class BaseApi<T> {
    protected endpoint: string;

    constructor(endpoint: string) {
        this.endpoint = endpoint;
    }

    async getAll(params: IQueryParams): Promise<IApiResponse<T>> {
        const response = await axiosInstance.get(this.endpoint, { params });
        return response.data;
    }

    async getById(id: ID): Promise<T> {
        const response = await axiosInstance.get(`${this.endpoint}/${id}`);
        return response.data.data || response.data;
    }

    async create(data: Partial<T> | FormData): Promise<T> {
        const isFormData = data instanceof FormData;
        const response = await axiosInstance.post(this.endpoint, data, {
            headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
        });
        return response.data;
    }

    async update(id: ID, data: Partial<T>): Promise<T> {
        const response = await axiosInstance.patch(`${this.endpoint}/${id}`, data);
        return response.data;
    }

    async delete(id: ID): Promise<void> {
        await axiosInstance.delete(`${this.endpoint}/${id}`);
    }
}
