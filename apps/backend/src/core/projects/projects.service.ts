// Отвечает за бизнес-операции с проектами внутри workspace.
import { Injectable, NotFoundException } from '@nestjs/common';
import { ProjectType, WorkspaceRole } from '../../../generated/prisma/enums';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { ProjectsRepository } from './projects.repository';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly projectsRepository: ProjectsRepository,
    private readonly workspacesService: WorkspacesService,
  ) {}

  async create(
    workspaceId: string,
    createProjectDto: CreateProjectDto,
    userId: string,
  ) {
    await this.workspacesService.assertAnyRole(workspaceId, userId, [
      WorkspaceRole.OWNER,
      WorkspaceRole.ADMIN,
    ]);

    const name =
      createProjectDto.name?.trim() || (await this.buildDefaultName(workspaceId));

    return this.projectsRepository.create({
      workspaceId,
      type: createProjectDto.type ?? ProjectType.DIAGRAM,
      name,
      description: createProjectDto.description?.trim(),
      createdById: userId,
    });
  }

  // Имя по умолчанию для проекта без названия: "Unnamed N", где N — порядковый номер в workspace.
  private async buildDefaultName(workspaceId: string) {
    const count = await this.projectsRepository.countForWorkspace(workspaceId);

    return `Unnamed ${count + 1}`;
  }

  async findManyForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    return this.projectsRepository.findManyForWorkspace(workspaceId);
  }

  async findByIdForUser(id: string, userId: string) {
    const project = await this.projectsRepository.findByIdForUser(id, userId);

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async assertAccess(id: string, userId: string) {
    await this.findByIdForUser(id, userId);
  }

  async assertCreateDiagramAccess(id: string, userId: string) {
    const project = await this.findByIdForUser(id, userId);

    await this.workspacesService.assertAnyRole(project.workspaceId, userId, [
      WorkspaceRole.OWNER,
      WorkspaceRole.ADMIN,
      WorkspaceRole.MEMBER,
    ]);
  }
}
