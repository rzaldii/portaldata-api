// GET /api/jenis-data
export interface KamasutaJenisDataItem {
  id: number;
  nama: string;
}

export interface KamasutaJenisDataResponse {
  status: string;
  data: KamasutaJenisDataItem[];
}

// ============================================================
// Raw Kamasuta API Response Types
// ============================================================

// GET /api/judul-list
export interface KamasutaJudulItem {
  data_id: number;
  judul_id: number | null;
  parameter_id: number;
  tahun: number | string;
  sumber_data: string | null;
  opd_id: number | null;
  jenis_data_id: number | null;
  judul: string;
  parameter_data?: string[];
  kolom_total_nilai?: Record<string, string>;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface KamasutaJudulListResponse {
  current_page?: number;
  data: KamasutaJudulItem[];
  total?: number;
  per_page?: number;
  last_page?: number;
}

// GET /api/judul/{id}
export interface KamasutaKolom {
  id: number;
  urut: number;
  nama: string;
  tipe: string;
  kelompok_id: number | null;
}

export interface KamasutaJudulDetail {
  data_id: number;
  tahun: number | string;
  judul: string;
  sumber_data: string | null;
  opd_id: number | null;
  parameter_id: number;
  jenis_data_id: number | null;
  kolom: KamasutaKolom[];
  parameter_data: string[];
  created_at?: string | null;
  updated_at?: string | null;
}

// GET /api/nilai-per-judul/{id}
export interface KamasutaNilaiItem {
  parameter: string;
  nilai: Record<string, string | number>;
  tahun?: number | string;
  id?: number;
  [key: string]: unknown;
}

export interface KamasutaNilaiPerJudulResponse {
  message?: string;
  total_parameter?: number;
  data: KamasutaNilaiItem[];
}

// ============================================================
// Metadata API Types
// ============================================================

// GET /api/indikator/{tahun}
export interface KamasutaIndikatorItem {
  id: number;
  nama: string;
  satuan?: string;
  deskripsi?: string;
  tahun?: number | string;
}

export interface KamasutaIndikatorResponse {
  data: KamasutaIndikatorItem[];
}

// GET /api/sumber-data
export interface KamasutaSumberDataItem {
  id: number;
  nama: string;
  url?: string;
  keterangan?: string;
}

export interface KamasutaSumberDataResponse {
  data: KamasutaSumberDataItem[];
}

// ============================================================
// GET /api/parameter/{id}
// ============================================================

export interface KamasutaParameterItem {
  id: number;
  nama: string;
  satuan?: string;
  deskripsi?: string;
}

export interface KamasutaParameterResponse {
  parameter_id: number;
  nama: string;
  data: string[];
}
