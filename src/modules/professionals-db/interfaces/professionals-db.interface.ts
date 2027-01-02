export interface ProfessionalFilters {
  categoryReferenceId?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  minRating?: number;
  maxPrice?: number;
  isAvailable?: boolean;
  search?: string;
  /** Solo APPROVED: vista pública/cliente (admin y gestores ven todos los estados). */
  onlyApproved?: boolean;
  page?: number;
  pageSize?: number;
}

export interface ProfessionalStats {
  totalServices: number;
  completedServices: number;
  totalEarnings: number;
  averageRating: number;
  totalRatings: number;
}
