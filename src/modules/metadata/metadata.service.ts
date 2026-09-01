import kamasutaClient from '../kamasuta/kamasuta.client';
import { cache, CacheTTL } from '../../config/cache';
import { createNotFoundError } from '../../utils/response';
import { getDatasetBySlug } from '../dataset/dataset.service';
import { NOT_AVAILABLE, type MetadataResponse } from './metadata.types';


export async function getMetadataBySlug(
  slug: string
): Promise<MetadataResponse> {


  const cacheKey = `metadata:${slug}`;


  const cached =
    cache.get<MetadataResponse>(cacheKey);


  if (cached) {
    return cached;
  }



  const dataset =
    await getDatasetBySlug(slug);



  if (!dataset) {
    throw createNotFoundError('Dataset');
  }



  /*
   Ambil detail asli Kamasuta
  */

  const detailResponse =
    await kamasutaClient.get<any>(
      `/judul/${dataset.id}`
    );


  const raw =
    detailResponse.data.data;



  if (!raw) {
    throw createNotFoundError('Dataset metadata');
  }



  /*
    Parameter
  */

  let parameter: any[] = [];


  if (raw.parameter_id) {

    try {

      const parameterResponse =
        await kamasutaClient.get<any>(
          `/parameter/${raw.parameter_id}`
        );


      parameter =
        parameterResponse.data.data ?? [];


    } catch (error) {

      console.log(
        'Parameter tidak tersedia'
      );

    }

  }




  const metadata: MetadataResponse = {


    dataset: {


      id: raw.data_id,


      judul: raw.judul,


      tahun: raw.tahun,


      opd:
        raw.opd_id
          ? `OPD ID ${raw.opd_id}`
          : NOT_AVAILABLE,


      sumberData:
        raw.sumber_data ??
        NOT_AVAILABLE,


      deskripsi:
        NOT_AVAILABLE,


    },



    indikator:
      (raw.kolom ?? []).map(
        (item: any) => ({

          id: item.id,

          nama: item.nama,

          satuan: item.tipe

        })
      ),



    parameter,



    sumberData: [
      {
        id: raw.sumber_data,
        nama: raw.sumber_data
      }
    ]

  };



  cache.set(
    cacheKey,
    metadata,
    CacheTTL.METADATA
  );



  return metadata;


}