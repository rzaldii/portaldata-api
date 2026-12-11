export interface DatasetListItem {
  id: number;
  slug: string;
  judul: string;
  tahun: number | string;
  sumberData: string;
  opd: string;
  kategoriId: number | null;
  kategori: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface DatasetListResponse {
  data: DatasetListItem[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

export interface DatasetDetailResponse {
  id: number;
  slug: string;
  judul: string;
  tahun: number | string;
  opd: string;
  sumberData: string;
  deskripsi: string;
  kategoriId: number | null;
  kategori: string;
  indikator: IndikatorItem[];
  createdAt: string | null;
  updatedAt: string | null;
}

export interface IndikatorItem {
  id: number;
  nama: string;
  satuan: string;
}

// Generic table format for frontend
export interface TableColumn {
  key: string;
  label: string;
}

export interface TableResponse {
  columns: TableColumn[];
  rows: Record<string, string | number>[];
  total: number;
}

// Query params for dataset list
export interface DatasetListQuery {
  page?: string;
  perPage?: string;
  search?: string;
  opd?: string;
  tahun?: string;
  sort?: string;
  kategoriId?: string;
}
