export interface Dashboard {
  id: number;
  title: string;
  description: string;
  imagePath: string;
  imageUrl: string;
  url: string;
  status: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardQuery {
  page?: string;
  perPage?: string;
  search?: string;
  status?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

export interface CreateDashboardInput {
  title: string;
  description: string;
  url: string;
  status?: boolean;
}

export type UpdateDashboardInput = Partial<CreateDashboardInput>;

export interface ToggleStatusInput {
  status: boolean;
}

export interface UploadImageResponse {
  imagePath: string;
  imageUrl: string;
}