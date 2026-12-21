import { Controller, Get, Post, Body, Patch, Param, Delete, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { UpiDetailsService } from './upi-details.service';
import { CreateUpiDetailDto } from './dto/create-upi-detail.dto';
import { UpdateUpiDetailDto } from './dto/update-upi-detail.dto';

@ApiTags('UPI Details')
@Controller('upi-details')
export class UpiDetailsController {
  constructor(private readonly upiDetailsService: UpiDetailsService) {}

  @Post()
  @ApiOperation({ summary: 'Add a new UPI payment detail' })
  async create(@Body() createDto: CreateUpiDetailDto) {
    const data = await this.upiDetailsService.create(createDto);
    return {
      success: true,
      message: 'UPI detail added successfully',
      data,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all UPI payment details (admin)' })
  async findAll() {
    const data = await this.upiDetailsService.findAll();
    return {
      success: true,
      data,
    };
  }

  @Get('active')
  @ApiOperation({ summary: 'Get active UPI payment details (frontend)' })
  async findActive() {
    const data = await this.upiDetailsService.findActive();
    return {
      success: true,
      data,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a UPI payment detail' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDto: UpdateUpiDetailDto,
  ) {
    const data = await this.upiDetailsService.update(id, updateDto);
    return {
      success: true,
      message: 'UPI detail updated successfully',
      data,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a UPI payment detail' })
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.upiDetailsService.remove(id);
    return {
      success: true,
      message: 'UPI detail deleted successfully',
    };
  }
}
