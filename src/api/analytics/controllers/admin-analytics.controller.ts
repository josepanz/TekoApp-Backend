// src/api/analytics/controllers/admin-analytics.controller.ts
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard, PermissionsGuard } from '@modules/auth/guards';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { AnalyticsApiService } from '../services/analytics.service';
import { AnalyticsQueryRequestDTO } from '../dtos/request/analytics-query.request.dto';
import { DashboardStatsResponseDTO } from '../dtos/response/dashboard-stats.response.dto';
import { CategoryPerformanceResponseDTO } from '../dtos/response/category-performance.response.dto';
import {
  ApplyAnalyticsControllerDocs,
  ApplyDashboardStatsDocs,
  ApplyCategoryPerformanceDocs,
} from '../docs/analytics.docs';

@Controller('admin/analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApplyAnalyticsControllerDocs()
export class AdminAnalyticsController {
  constructor(private readonly analyticsApiService: AnalyticsApiService) {}

  @Get('dashboard')
  @Permissions(PERMISSIONS.DASHBOARD, PERMISSIONS.ADMIN.ALL)
  @ApplyDashboardStatsDocs()
  async getDashboardStats(
    @Query() query: AnalyticsQueryRequestDTO,
  ): Promise<DashboardStatsResponseDTO> {
    return this.analyticsApiService.getDashboardMetrics(query);
  }

  @Get('categories')
  @Permissions(PERMISSIONS.DASHBOARD, PERMISSIONS.ADMIN.ALL)
  @ApplyCategoryPerformanceDocs()
  async getCategoryPerformance(
    @Query() query: AnalyticsQueryRequestDTO,
  ): Promise<CategoryPerformanceResponseDTO> {
    return this.analyticsApiService.getCategoriesPerformanceMetrics(query);
  }
}
