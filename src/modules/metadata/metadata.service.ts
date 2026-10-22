import kamasutaClient from '../kamasuta/kamasuta.client';
import { cache, CacheTTL } from '../../config/cache';
import { createNotFoundError } from '../../utils/response';
import { getDatasetBySlug } from '../dataset/dataset.service';
import { NOT_AVAILABLE, type MetadataResponse, type MetadataParameter } from './metadata.types';

export async function getMetadataBySlug(slug: string): Promise<MetadataResponse> {
  const cacheKey = `metadata:${slug}`;

  const cached = cache.get<MetadataResponse>(cacheKey);

  if (cached) {
    return cached;
  }

  const dataset = await getDatasetBySlug(slug);

  if (!dataset) {
    throw createNotFoundError('Dataset');
  }

  /*
   Ambil detail asli Kamasuta
  */

  const detailResponse = await kamasutaClient.get<Record<string, unknown>>(`/judul/${dataset.id}`);

  const raw = detailResponse.data.data as Record<string, unknown>;

  if (!raw) {
    throw createNotFoundError('Dataset metadata');
  }

  /*
    Parameter
  */

  let parameter: MetadataParameter[] = [];

  if (raw.parameter_id) {
    try {
      const parameterResponse = await kamasutaClient.get<Record<string, unknown>>(`/parameter/${raw.parameter_id}`);

      parameter = ((parameterResponse.data.data as unknown[]) ?? []).map((item) => ({
        nama: String((item as Record<string, unknown>).nama ?? ''),
      }));
    } catch {
      console.log('Parameter tidak tersedia');
    }
  }

  const metadata: MetadataResponse = {
    dataset: {
      id: Number(raw.data_id ?? 0),

      judul: String(raw.judul ?? ''),

      tahun: (raw.tahun as string | number) ?? 0,

      opd: raw.opd_id ? `OPD ID ${raw.opd_id}` : NOT_AVAILABLE,

      sumberData: String(raw.sumber_data ?? NOT_AVAILABLE),

      deskripsi: NOT_AVAILABLE,
    },

    indikator: ((raw.kolom as unknown[]) ?? []).map((item) => {
      const col = item as Record<string, unknown>;
      return {
        id: Number(col.id ?? 0),
        nama: String(col.nama ?? ''),
        satuan: String(col.tipe ?? ''),
      };
    }),

    parameter,

    sumberData: [
      {
        id: (raw.sumber_data as string | number) ?? NOT_AVAILABLE,
        nama: String(raw.sumber_data ?? NOT_AVAILABLE),
      },
    ],
  };

  cache.set(cacheKey, metadata, CacheTTL.METADATA);

  return metadata;
}
