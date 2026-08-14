import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AvailabilityService } from './availability.service';
import { AvailabilityQueryDto } from './dto/appointment.dto';

/** Bookable availability for patients (spec §10). Requires authentication. */
@ApiTags('availability')
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  async slots(@Query() query: AvailabilityQueryDto) {
    return this.availability.getSlots(query);
  }

  @Get('dates')
  async dates(@Query() query: AvailabilityQueryDto) {
    return { dates: await this.availability.getAvailableDates(query) };
  }
}
