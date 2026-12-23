// Подмодуль diagrams: Отвечает за бизнес-операции с диаграммами внутри проектов.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUniqueConstraintViolation } from '../../../common/database/unique-constraint';
import { ProjectType } from '../../../../generated/prisma/enums';
import { canPerform } from '../../../core/workspaces/workspace-permissions';
import { ProjectsService } from '../../../core/projects/projects.service';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { BlockPresetFieldsValidator } from '../block-presets/block-preset-fields.validator';
import { DiagramsRepository } from './diagrams.repository';
import { CreateDiagramDto } from './dto/create-diagram.dto';
import { UpdateDiagramDto } from './dto/update-diagram.dto';

@Injectable()
export class DiagramsService {
  constructor(
    private readonly diagramsRepository: DiagramsRepository,
    private readonly projectsService: ProjectsService,
    private readonly workspacesService: WorkspacesService,
    private readonly blockPresetFieldsValidator: BlockPresetFieldsValidator,
  ) {}

  async create(
    projectId: string,
    createDiagramDto: CreateDiagramDto,
    userId: string,
  ) {
    const project = await this.projectsService.assertAction(
      projectId,
      userId,
      'editDiagrams',
    );
    this.assertDiagramProject(project);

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
    const access = await this.assertEditAccess(diagramId, userId);

    this.assertContentIntegrity(updateDiagramDto);

    // Значения кастомных полей нод проверяем против схемы пресетов workspace проекта.
    await this.blockPresetFieldsValidator.validateNodeFields(
      access.workspaceId,
      updateDiagramDto.nodes.map((node) => ({
        presetId: node.presetId,
        fields: node.metadata?.fields as Record<string, unknown> | undefined,
      })),
    );

    const replaced = await this.diagramsRepository
      .replaceContent(diagramId, {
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
      })
      .catch((error: unknown) => {
        // Id узлов и связей глобальны: такой id уже занят в другой диаграмме.
        if (isUniqueConstraintViolation(error)) {
          throw new BadRequestException(
            'Node or edge id is already used by another diagram',
          );
        }
        throw error;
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

  async findManyForProject(projectId: string, userId: string) {
    const project = await this.projectsService.assertAccess(projectId, userId);
    this.assertDiagramProject(project);

    return this.diagramsRepository.findManyForProject(projectId);
  }

  async findProjectCardSummaries(workspaceId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    return this.diagramsRepository.findProjectCardSummaries(
      workspaceId,
      userId,
    );
  }

  async findByIdForUser(id: string, userId: string) {
    const diagram = await this.diagramsRepository.findByIdForUser(id, userId);

    if (!diagram) {
      throw new NotFoundException('Diagram not found');
    }

    return diagram;
  }

  // Доступ к мутации одним запросом: не-участник получает 404, участник без права — 403.
  async assertEditAccess(diagramId: string, userId: string) {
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

  private assertDiagramProject(project: { type: ProjectType }) {
    if (project.type !== ProjectType.DIAGRAM) {
      throw new NotFoundException('Diagram project not found');
    }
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
