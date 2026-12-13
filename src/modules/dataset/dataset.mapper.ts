import type {
  KamasutaJudulItem,
  KamasutaJudulDetail,
  KamasutaNilaiItem,
} from '../kamasuta/kamasuta.types';

import type {
  DatasetListItem,
  DatasetDetailResponse,
  TableResponse,
  TableColumn,
} from './dataset.types';

import { slugify } from '../../utils/slugify';

// ============================================================
// LIST MAPPER
// ============================================================

export function mapJudulToListItem(
  raw: KamasutaJudulItem,
  _: number | undefined,
  __: KamasutaJudulItem[],
  kategoriMap: Map<number, string> = new Map()
): DatasetListItem {
  return {
    id: raw.data_id,
    slug: slugify(`${raw.judul}-${raw.data_id}`),
    judul: raw.judul,
    tahun: raw.tahun,
    sumberData: raw.sumber_data ?? 'Tidak tersedia pada sumber data',
    opd: raw.opd_id ? `OPD ID ${raw.opd_id}` : 'Tidak tersedia pada sumber data',
    kategoriId: raw.jenis_data_id,
    kategori: raw.jenis_data_id ? kategoriMap.get(raw.jenis_data_id) ?? 'Lainnya' : 'Lainnya',
    createdAt: raw.created_at ?? null,
    updatedAt: raw.updated_at ?? null,
  };
}

// ============================================================
// DETAIL MAPPER
// ============================================================

export function mapJudulToDetail(
  raw: KamasutaJudulDetail,
  kategoriMap: Map<number, string> = new Map()
): DatasetDetailResponse {
  return {
    id: raw.data_id,
    slug: slugify(`${raw.judul}-${raw.data_id}`),
    judul: raw.judul,
    tahun: raw.tahun,
    opd: raw.opd_id ? `OPD ID ${raw.opd_id}` : 'Tidak tersedia pada sumber data',
    sumberData: raw.sumber_data ?? 'Tidak tersedia pada sumber data',
    deskripsi: 'Tidak tersedia pada sumber data',
    kategoriId: raw.jenis_data_id,
    kategori: raw.jenis_data_id ? kategoriMap.get(raw.jenis_data_id) ?? 'Lainnya' : 'Lainnya',
    indikator: raw.kolom.map((item) => ({
      id: item.id,
      nama: item.nama,
      satuan: item.tipe,
    })),
    createdAt: raw.created_at ?? null,
    updatedAt: raw.updated_at ?? null,
  };
}

// ============================================================
// TABLE MAPPER
// ============================================================

export function mapNilaiToTable(rawItems: KamasutaNilaiItem[]): TableResponse {
  if (!rawItems.length) {
    return {
      columns: [],
      rows: [],
      total: 0,
    };
  }

  const dynamicColumns = Object.keys(rawItems[0].nilai);

  const columns: TableColumn[] = [
    {
      key: 'parameter',
      label: 'Parameter',
    },

    ...dynamicColumns.map((col) => ({
      key: col,

      label: col,
    })),
  ];

  const rows = rawItems.map((item) => {
    const row: Record<string, string | number> = {};

    row.parameter = item.parameter;

    Object.entries(item.nilai).forEach(([key, value]) => {
      row[key] = value;
    });

    return row;
  });

  return {
    columns,

    rows,

    total: rows.length,
  };
}
