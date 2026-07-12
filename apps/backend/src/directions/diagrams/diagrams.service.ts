// Отвечает за бизнес-операции с диаграммами внутри проектов.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { canPerform } from '../../core/workspaces/workspace-permissions';
import { ProjectsService } from '../../core/projects/projects.service';
import { BlockPresetsService } from './block-presets/block-presets.service';
import { DiagramsRepository } from './diagrams.repository';
import { CreateDiagramDto } from './dto/create-diagram.dto';
import { UpdateDiagramDto } from './dto/update-diagram.dto';
import {
  toPublicEdgeMetadata,
  toPublicNodeMetadata,
} from './public-diagram-metadata';
import { listDiagramTemplates } from './templates/diagram-templates';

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
    await this.projectsService.assertAction(projectId, userId, 'editDiagrams');

    const diagram = await this.diagramsRepository.create({
      projectId,
      name: createDiagramDto.name.trim(),
      description: createDiagramDto.description?.trim(),
    });

    // Создание диаграммы — активность в проекте: освежаем дату последнего обновления.
    await this.projectsService.touch(projectId);

    return diagram;
  }

  listPatterns() {
    return listDiagramTemplates().map((pattern) => ({
      key: pattern.key,
      name: pattern.name,
      version: pattern.version,
      description: pattern.description,
      nodes: pattern.nodes,
      edges: pattern.edges,
    }));
  }

  async replaceContent(
    diagramId: string,
    updateDiagramDto: UpdateDiagramDto,
    userId: string,
  ) {
    const access = await this.assertEditAccess(diagramId, userId);

    this.assertContentIntegrity(updateDiagramDto);

    // Значения кастомных полей нод проверяем против схемы пресетов workspace проекта.
    await this.blockPresetsService.validateNodeFields(
      access.workspaceId,
      updateDiagramDto.nodes.map((node) => ({
        presetId: node.presetId,
        fields: node.metadata?.fields as Record<string, unknown> | undefined,
      })),
    );

    const replaced = await this.diagramsRepository.replaceContent(diagramId, {
      name: updateDiagramDto.name?.trim(),
      previewImage: updateDiagramDto.previewImage,
      expectedUpdatedAt: new Date(updateDiagramDto.expectedUpdatedAt),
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

    // Optimistic lock: диаграмму изменили после загрузки клиентом — сохранение отклоняется.
    if (!replaced) {
      throw new ConflictException(
        'Diagram was modified by someone else. Reload it and retry.',
      );
    }

    // Сохранение контента диаграммы — активность в проекте: освежаем его updatedAt.
    await this.projectsService.touch(access.projectId);

    return this.findByIdForUser(diagramId, userId);
  }

  // Лёгкое переименование без замены контента; гейт — как у редактирования диаграммы.
  async rename(diagramId: string, name: string, userId: string) {
    const access = await this.assertEditAccess(diagramId, userId);

    const renamed = await this.diagramsRepository.rename(
      diagramId,
      name.trim(),
    );

    await this.projectsService.touch(access.projectId);

    return renamed;
  }

  async remove(diagramId: string, userId: string) {
    const access = await this.assertEditAccess(diagramId, userId);

    await this.diagramsRepository.delete(diagramId);

    await this.projectsService.touch(access.projectId);
  }

  async publish(diagramId: string, userId: string) {
    const access = await this.assertEditAccess(diagramId, userId);
    if (access.publicationStatus === 'PUBLISHED' && access.publicId) {
      return {
        publicationStatus: access.publicationStatus,
        publicId: access.publicId,
        publishedAt: access.publishedAt,
      };
    }
    const publication = await this.diagramsRepository.publish(
      diagramId,
      this.createPublicId(),
    );
    await this.projectsService.touch(access.projectId);
    return publication;
  }

  async rotatePublicId(diagramId: string, userId: string) {
    const access = await this.assertEditAccess(diagramId, userId);
    const publication = await this.diagramsRepository.publish(
      diagramId,
      this.createPublicId(),
    );
    await this.projectsService.touch(access.projectId);
    return publication;
  }

  async unpublish(diagramId: string, userId: string) {
    const access = await this.assertEditAccess(diagramId, userId);
    const publication = await this.diagramsRepository.unpublish(diagramId);
    await this.projectsService.touch(access.projectId);
    return publication;
  }

  async findPublished(publicId: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(publicId)) {
      throw new NotFoundException('Published diagram not found');
    }

    const diagram =
      await this.diagramsRepository.findPublishedByPublicId(publicId);
    if (!diagram) {
      throw new NotFoundException('Published diagram not found');
    }

    // Public API формирует собственный allowlist и не зависит только от Prisma select:
    // случайно добавленное repository-поле не должно стать частью публичного контракта.
    return {
      name: diagram.name,
      description: diagram.description,
      nodes: diagram.nodes.map((node) => ({
        id: node.id,
        presetId: node.presetId,
        type: node.type,
        title: node.title,
        description: node.description,
        positionX: node.positionX,
        positionY: node.positionY,
        metadata: toPublicNodeMetadata(node.metadata),
        presetIcon: node.preset?.icon ?? null,
        presetAccent: node.preset?.accent ?? null,
      })),
      edges: diagram.edges.map((edge) => ({
        id: edge.id,
        sourceNodeId: edge.sourceNodeId,
        targetNodeId: edge.targetNodeId,
        label: edge.label,
        metadata: toPublicEdgeMetadata(edge.metadata),
      })),
    };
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

  // Доступ к мутации одним запросом: не-участник получает 404, участник без права — 403.
  private async assertEditAccess(diagramId: string, userId: string) {
    const access = await this.diagramsRepository.findAccessById(
      diagramId,
      userId,
    );

    if (!access?.role) {
      throw new NotFoundException('Diagram not found');
    }

    if (!canPerform(access.role, 'editDiagrams')) {
      throw new ForbiddenException('Insufficient workspace role');
    }

    return access;
  }

  private createPublicId() {
    return randomBytes(32).toString('base64url');
  }

  // Целостность payload: дубли id и рёбра на несуществующие узлы — ошибка клиента,
  // а не повод молча отбросить данные.
  private assertContentIntegrity(updateDiagramDto: UpdateDiagramDto) {
    const nodeIds = new Set<string>();
    for (const node of updateDiagramDto.nodes) {
      if (nodeIds.has(node.id)) {
        throw new BadRequestException(`Duplicate node id: ${node.id}`);
      }
      nodeIds.add(node.id);
    }

    const edgeIds = new Set<string>();
    for (const edge of updateDiagramDto.edges) {
      if (edgeIds.has(edge.id)) {
        throw new BadRequestException(`Duplicate edge id: ${edge.id}`);
      }
      edgeIds.add(edge.id);

      if (!nodeIds.has(edge.sourceNodeId) || !nodeIds.has(edge.targetNodeId)) {
        throw new BadRequestException(
          `Edge ${edge.id} references a node that is not part of the diagram`,
        );
      }
    }
  }
}
