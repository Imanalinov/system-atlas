// Отвечает за бизнес-операции с диаграммами внутри проектов.
import { Injectable, NotFoundException } from '@nestjs/common';
import { ProjectsService } from '../../core/projects/projects.service';
import { BlockPresetsService } from './block-presets/block-presets.service';
import { DiagramsRepository } from './diagrams.repository';
import { CreateDiagramDto } from './dto/create-diagram.dto';
import { UpdateDiagramDto } from './dto/update-diagram.dto';

@Injectable()
export class DiagramsService {
  constructor(
    private readonly diagramsRepository: DiagramsRepository,
    private readonly projectsService: ProjectsService,
    private readonly blockPresetsService: BlockPresetsService,
  ) {}

  async create(
    projectId: string,
    createDiagramDto: CreateDiagramDto,
    userId: string,
  ) {
    await this.projectsService.assertCreateDiagramAccess(projectId, userId);

    const diagram = await this.diagramsRepository.create({
      projectId,
      name: createDiagramDto.name.trim(),
      description: createDiagramDto.description?.trim(),
    });

    // Создание диаграммы — активность в проекте: освежаем дату последнего обновления.
    await this.projectsService.touch(projectId);

    return diagram;
  }

  async replaceContent(
    diagramId: string,
    updateDiagramDto: UpdateDiagramDto,
    userId: string,
  ) {
    const existing = await this.diagramsRepository.findByIdForUser(
      diagramId,
      userId,
    );

    if (!existing) {
      throw new NotFoundException('Diagram not found');
    }

    await this.projectsService.assertCreateDiagramAccess(
      existing.projectId,
      userId,
    );

    // Значения кастомных полей нод проверяем против схемы пресетов workspace проекта.
    const project = await this.projectsService.findByIdForUser(
      existing.projectId,
      userId,
    );
    await this.blockPresetsService.validateNodeFields(
      project.workspaceId,
      updateDiagramDto.nodes.map((node) => ({
        presetId: node.presetId,
        fields: node.metadata?.fields as Record<string, unknown> | undefined,
      })),
    );

    await this.diagramsRepository.replaceContent(diagramId, {
      name: updateDiagramDto.name?.trim(),
      previewImage: updateDiagramDto.previewImage,
      nodes: updateDiagramDto.nodes.map((node) => ({
        id: node.id,
        presetId: node.presetId,
        type: node.type,
        title: node.title.trim(),
        description: node.description?.trim(),
        positionX: node.positionX,
        positionY: node.positionY,
        metadata: node.metadata,
      })),
      edges: updateDiagramDto.edges.map((edge) => ({
        id: edge.id,
        sourceNodeId: edge.sourceNodeId,
        targetNodeId: edge.targetNodeId,
        label: edge.label?.trim(),
        metadata: edge.metadata,
      })),
      layout: updateDiagramDto.layout,
    });

    // Сохранение контента диаграммы — активность в проекте: освежаем его updatedAt.
    await this.projectsService.touch(existing.projectId);

    return this.findByIdForUser(diagramId, userId);
  }

  // Лёгкое переименование без замены контента; гейт — как у создания/редактирования диаграммы.
  async rename(diagramId: string, name: string, userId: string) {
    const existing = await this.diagramsRepository.findByIdForUser(
      diagramId,
      userId,
    );

    if (!existing) {
      throw new NotFoundException('Diagram not found');
    }

    await this.projectsService.assertCreateDiagramAccess(
      existing.projectId,
      userId,
    );

    const renamed = await this.diagramsRepository.rename(diagramId, name.trim());

    await this.projectsService.touch(existing.projectId);

    return renamed;
  }

  async remove(diagramId: string, userId: string) {
    const existing = await this.diagramsRepository.findByIdForUser(
      diagramId,
      userId,
    );

    if (!existing) {
      throw new NotFoundException('Diagram not found');
    }

    await this.projectsService.assertCreateDiagramAccess(
      existing.projectId,
      userId,
    );

    await this.diagramsRepository.delete(diagramId);

    await this.projectsService.touch(existing.projectId);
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
