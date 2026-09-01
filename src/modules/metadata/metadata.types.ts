// ============================================================
// Metadata Module Types
// ============================================================


export interface MetadataIndikator {

  id: number;

  nama: string;

  satuan: string;

}



export interface MetadataSumberData {

  id: string | number;

  nama: string;

}



export interface MetadataParameter {

  nama: string;

}



export interface MetadataResponse {


  dataset: {

    id: number;

    judul: string;

    tahun: number | string;

    opd: string;

    sumberData: string;

    deskripsi: string;

  };



  indikator: MetadataIndikator[];



  sumberData: MetadataSumberData[];



  parameter: MetadataParameter[];


}



export const NOT_AVAILABLE =
  'Tidak tersedia pada sumber data';