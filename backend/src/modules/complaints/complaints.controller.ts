import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Model, Types } from 'mongoose';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { CLOCK, Clock } from '@common/utils/clock';
import { AuditService } from '@modules/audit/audit.service';
import { Complaint, ComplaintDocument } from './schemas/complaint.schema';
import { CreateComplaintDto, ResolveComplaintDto } from './dto/complaint.dto';

@ApiTags('Complaints')
@ApiBearerAuth()
@Controller()
export class ComplaintsController {
  constructor(
    @InjectModel(Complaint.name)
    private readonly complaintModel: Model<ComplaintDocument>,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly auditService: AuditService,
  ) {}

  @Post('complaints')
  @ApiOperation({ summary: 'File a complaint (any authenticated user)' })
  async create(
    @Body() dto: CreateComplaintDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const doc = await this.complaintModel.create({
      userId: new Types.ObjectId(user.userId),
      role: user.role,
      subject: dto.subject,
      description: dto.description,
      status: 'OPEN',
    });
    return doc.toJSON() as Record<string, unknown>;
  }

  @Get('complaints/me')
  @ApiOperation({ summary: 'List own complaints' })
  async listOwn(@CurrentUser() user: AuthenticatedUser) {
    const items = await this.complaintModel
      .find({ userId: new Types.ObjectId(user.userId) })
      .sort({ createdAt: -1 })
      .exec();
    return { data: items.map((c) => c.toJSON() as Record<string, unknown>) };
  }

  @Get('admin/complaints')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List all complaints (Admin)' })
  async listAll() {
    const items = await this.complaintModel.find().sort({ createdAt: -1 }).limit(100).exec();
    return { data: items.map((c) => c.toJSON() as Record<string, unknown>) };
  }

  @Post('admin/complaints/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Resolve or dismiss a complaint (Admin)' })
  async resolve(
    @Param('id') id: string,
    @Body() dto: ResolveComplaintDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Complaint not found' });
    }
    const doc = await this.complaintModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Complaint not found' });
    }
    doc.status = dto.status;
    doc.resolutionNotes = dto.resolutionNotes ?? null;
    doc.resolvedByUserId = new Types.ObjectId(user.userId);
    doc.resolvedAt = this.clock.now();
    await doc.save();

    await this.auditService.log({
      userId: user.userId,
      role: user.role,
      action: 'COMPLAINT_RESOLVED',
      entityType: 'Complaint',
      entityId: String(doc._id),
      newValue: { status: dto.status, resolutionNotes: dto.resolutionNotes ?? null },
    });

    return doc.toJSON() as Record<string, unknown>;
  }
}
