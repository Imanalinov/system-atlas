// Реализует минимальный application contract направления system-map поверх общего Project.

import { Injectable, NotFoundException } from '@nestjs/common';
import { ProjectType } from '../../../generated/prisma/enums';
import { ProjectsService } from '../../core/projects/projects.service';

@Injectable()
export class SystemMapService {
  constructor(private readonly projectsService: ProjectsService) {}

  async findProject(projectId: string, userId: string) {
    const project = await this.projectsService.assertAccess(projectId, userId);
    this.assertSystemMapProject(project);

    return {
      projectId: project.id,
      name: project.name,
      description: project.description,
      status: 'ARCHITECTURE_PROBE' as const,
    };
  }

  async findProjectCardSummaries(workspaceId: string, userId: string) {
    const projects = await this.projectsService.findManyForWorkspace(
      workspaceId,
      userId,
    );

    return projects
      .filter((project) => project.type === ProjectType.SYSTEM_MAP)
      .map((project) => ({
        projectId: project.id,
        itemCount: 0,
      }));
  }

  private assertSystemMapProject(project: { type: ProjectType }) {
    if (project.type !== ProjectType.SYSTEM_MAP) {
      throw new NotFoundException('System map project not found');
    }
  }
}
