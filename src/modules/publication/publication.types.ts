export interface Publication {
  id: number;
  file_name: string;
  file_url: string;
  created_at: Date;
  updated_at: Date;
}

export interface PublicationQuery {
  page?: string;
  perPage?: string;
  search?: string;
  sort?: string;
}
  