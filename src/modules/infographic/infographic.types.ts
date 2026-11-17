export interface Infographic {
  id: number;
  title: string;
  description: string | null;
  imageUrls: string[];
  category: string;
  tags: string[];
  viewCount: number;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface InfographicQuery {
  page?: string;
  perPage?: string;
  search?: string;
  category?: string;
  isPublished?: string;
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