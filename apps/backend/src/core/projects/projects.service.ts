// Отвечает за бизнес-операции с проектами внутри workspace.
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProjectType } from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';
import {
  canPerform,
  WorkspaceAction,
} from '../workspaces/workspace-permissions';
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
    await this.workspacesService.assertAction(
      workspaceId,
      userId,
      'createProject',
    );

    const name =
      createProjectDto.name?.trim() ||
      (await this.buildDefaultName(workspaceId));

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

  async update(
    id: string,
    updateProjectDto: { name?: string; description?: string },
    userId: string,
  ) {
    await this.assertAction(id, userId, 'updateProject');

    return this.projectsRepository.update(id, {
      name: updateProjectDto.name?.trim(),
      description: updateProjectDto.description?.trim(),
    });
  }

  async remove(id: string, userId: string) {
    await this.assertAction(id, userId, 'deleteProject');

    await this.projectsRepository.delete(id);
  }

  // Помечает проект как обновлённый (последняя активность); без проверки роли —
  // вызывается из операций над диаграммами, которые уже проверили доступ.
  async touch(projectId: string, transaction?: Prisma.TransactionClient) {
    if (transaction) {
      await this.projectsRepository.touch(projectId, transaction);
      return;
    }

    await this.projectsRepository.touch(projectId);
  }

  async findManyForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    return this.projectsRepository.findManyForWorkspace(workspaceId, userId);
  }

  async findByIdForUser(id: string, userId: string) {
    const project = await this.projectsRepository.findByIdForUser(id, userId);

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  // Проект + роль пользователя одним запросом: не-участник получает 404 (не раскрываем
  // существование проекта), участник без права на действие — 403.
  async assertAction(id: string, userId: string, action: WorkspaceAction) {
    const project = await this.projectsRepository.findByIdWithRole(id, userId);

    if (!project?.role) {
      throw new NotFoundException('Project not found');
    }

    if (!canPerform(project.role, action)) {
      throw new ForbiddenException('Insufficient workspace role');
    }

    return project;
  }

  assertAccess(id: string, userId: string) {
    return this.assertAction(id, userId, 'viewWorkspace');
  }
}
