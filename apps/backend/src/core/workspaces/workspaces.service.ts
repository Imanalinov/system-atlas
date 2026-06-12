// Отвечает за бизнес-операции с workspace и проверку membership.
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { WorkspacesRepository } from './workspaces.repository';

@Injectable()
export class WorkspacesService {
  constructor(private readonly workspacesRepository: WorkspacesRepository) {}

  create(createWorkspaceDto: CreateWorkspaceDto, userId: string) {
    return this.workspacesRepository.createForOwner({
      name: createWorkspaceDto.name.trim(),
      ownerId: userId,
    });
  }

  findManyForUser(userId: string) {
    return this.workspacesRepository.findManyForUser(userId);
  }

  async findByIdForUser(id: string, userId: string) {
    const workspace = await this.workspacesRepository.findByIdForUser(
      id,
      userId,
    );

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    return workspace;
  }

  async assertMembership(id: string, userId: string) {
    const isMember = await this.workspacesRepository.isMember(id, userId);

    if (!isMember) {
      throw new NotFoundException('Workspace not found');
    }
  }

  async assertAnyRole(
    id: string,
    userId: string,
    allowedRoles: WorkspaceRole[],
  ) {
    const member = await this.workspacesRepository.findMember(id, userId);

    if (!member) {
      throw new NotFoundException('Workspace not found');
    }

    if (!allowedRoles.includes(member.role)) {
      throw new ForbiddenException('Insufficient workspace role');
    }
  }

  assertRole(id: string, userId: string, role: WorkspaceRole) {
    return this.assertAnyRole(id, userId, [role]);
  }
}
