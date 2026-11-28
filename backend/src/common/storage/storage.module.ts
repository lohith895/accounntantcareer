import { Global, Module } from '@nestjs/common';
import { LocalDiskStorage, StorageService } from './storage.service';

@Global()
@Module({
  providers: [
    LocalDiskStorage,
    {
      provide: StorageService,
      useExisting: LocalDiskStorage,
    },
  ],
  exports: [StorageService, LocalDiskStorage],
})
export class StorageModule {}
