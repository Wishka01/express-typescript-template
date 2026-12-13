export interface Pagination {
  offset: number;
  limit: number;
}

export interface PaginatedResult<Item> {
  items: Item[];
  total: number;
}
