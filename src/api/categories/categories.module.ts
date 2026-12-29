import { Module } from '@nestjs/common';
import { CategoriesController } from './controllers/categories.controller';
import { AdminCategoriesController } from './controllers/admin-categories.controller';
import { CategoriesService } from './services/categories.service';
import { CategoriesDbModule } from '@/modules/categories-db/categories-db.module';

@Module({
  imports: [CategoriesDbModule],
  controllers: [CategoriesController, AdminCategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
