import { Module } from '@nestjs/common';
import {
  AdminTreatmentTypeController,
  TreatmentTypeController,
} from './treatment-types/treatment-type.controller';
import { TreatmentTypeService } from './treatment-types/treatment-type.service';
import { AdminLocationController, LocationController } from './locations/location.controller';
import { LocationService } from './locations/location.service';
import {
  AdminPractitionerController,
  PractitionerController,
} from './practitioners/practitioner.controller';
import { PractitionerService } from './practitioners/practitioner.service';
import { AvailabilityController } from './availability/availability.controller';
import { AvailabilityService } from './availability/availability.service';
import { BlockedPeriodController } from './blocked-periods/blocked-period.controller';
import { BlockedPeriodService } from './blocked-periods/blocked-period.service';
import { AdminHolidayController, HolidayController } from './holidays/holiday.controller';
import { HolidayService } from './holidays/holiday.service';
import { HOLIDAY_PROVIDER } from './holidays/holiday-provider';
import { BuiltinHolidayProvider } from './holidays/builtin-holiday.provider';
import {
  AdminClinicSettingsController,
  ClinicSettingsController,
} from './settings/clinic-settings.controller';
import { ClinicSettingsService } from './settings/clinic-settings.service';

/**
 * Clinic configuration module (spec §7-§9, §17.4): treatment catalogue,
 * locations, practitioners, working hours/exceptions, blocked periods, holiday
 * behavior and clinic profile. Repository ports are bound globally by
 * PersistenceModule.
 */
@Module({
  controllers: [
    TreatmentTypeController,
    AdminTreatmentTypeController,
    LocationController,
    AdminLocationController,
    PractitionerController,
    AdminPractitionerController,
    AvailabilityController,
    BlockedPeriodController,
    HolidayController,
    AdminHolidayController,
    ClinicSettingsController,
    AdminClinicSettingsController,
  ],
  providers: [
    TreatmentTypeService,
    LocationService,
    PractitionerService,
    AvailabilityService,
    BlockedPeriodService,
    HolidayService,
    { provide: HOLIDAY_PROVIDER, useClass: BuiltinHolidayProvider },
    ClinicSettingsService,
  ],
  exports: [
    TreatmentTypeService,
    PractitionerService,
    AvailabilityService,
    HolidayService,
    ClinicSettingsService,
  ],
})
export class ClinicModule {}
