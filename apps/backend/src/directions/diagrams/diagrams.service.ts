// Отвечает за бизнес-операции с диаграммами внутри проектов.
import { Injectable, NotFoundException } from '@nestjs/common';
import { ProjectsService } from '../../core/projects/projects.service';
import { DiagramsRepository } from './diagrams.repository';
import { CreateDiagramDto } from './dto/create-diagram.dto';

@Injectable()
export class DiagramsService {
  constructor(
    private readonly diagramsRepository: DiagramsRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async create(
    projectId: string,
    createDiagramDto: CreateDiagramDto,
    userId: string,
  ) {
    await this.projectsService.assertCreateDiagramAccess(projectId, userId);

    return this.diagramsRepository.create({
      projectId,
      name: createDiagramDto.name.trim(),
      description: createDiagramDto.description?.trim(),
    });
  }

  async findManyForProject(projectId: string, userId: string) {
    await this.projectsService.assertAccess(projectId, userId);

    return this.diagramsRepository.findManyForProject(projectId);
  }

  async findByIdForUser(id: string, userId: string) {
    const diagram = await this.diagramsRepository.findByIdForUser(id, userId);

    if (!diagram) {
      throw new NotFoundException('Diagram not found');
    }

    return diagram;
  }
}
