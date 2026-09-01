import type { KamasutaIndikatorItem, KamasutaSumberDataItem, KamasutaParameterItem } from '../kamasuta/kamasuta.types';
import type { MetadataIndikator, MetadataSumberData, MetadataParameter } from './metadata.types';
import { NOT_AVAILABLE } from './metadata.types';

export function mapIndikator(raw: KamasutaIndikatorItem): MetadataIndikator {
  return {
    id: raw.id,
    nama: raw.nama ?? NOT_AVAILABLE,
    satuan: raw.satuan ?? NOT_AVAILABLE
  };
}

export function mapSumberData(raw: KamasutaSumberDataItem): MetadataSumberData {
  return {
    id: raw.id,
    nama: raw.nama ?? NOT_AVAILABLE
  };
}

export function mapParameter(
  raw: string,
  index: number
): MetadataParameter {

  return {

    nama: raw,

  };

}