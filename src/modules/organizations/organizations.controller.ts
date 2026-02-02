import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { OrganizationsService } from './organizations.service';
import {
  CreateOrganizationDto,
  TopUpBalanceDto,
} from './dto/create-organization.dto';
import { Organization } from './entities/organization.entity';

@ApiTags('organizations')
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new organization' })
  @ApiBody({ type: CreateOrganizationDto })
  @ApiResponse({ status: 201, description: 'Organization created' })
  async create(@Body() dto: CreateOrganizationDto): Promise<Organization> {
    return this.organizationsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all organizations' })
  @ApiResponse({ status: 200, description: 'List of organizations' })
  async findAll(): Promise<Organization[]> {
    return this.organizationsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get organization by ID' })
  @ApiResponse({ status: 200, description: 'Organization details' })
  @ApiResponse({ status: 404, description: 'Organization not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Organization> {
    return this.organizationsService.findOne(id);
  }

  @Patch(':id/balance')
  @ApiOperation({ summary: 'Top up organization balance' })
  @ApiBody({ type: TopUpBalanceDto })
  @ApiResponse({ status: 200, description: 'Balance updated' })
  @ApiResponse({ status: 404, description: 'Organization not found' })
  async topUpBalance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TopUpBalanceDto,
  ): Promise<Organization> {
    return this.organizationsService.topUpBalance(id, dto);
  }
}
