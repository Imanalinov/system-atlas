// Управляет публикацией, ротацией public id и безопасной публичной выдачей диаграммы.

import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { SecurityAuditAction } from '../../../../generated/prisma/enums';
import { ProjectsService } from '../../../core/projects/projects.service';
import { SecurityAuditService } from '../../../core/security-audit/security-audit.service';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { DiagramsRepository } from '../core/diagrams.repository';
import { DiagramsService } from '../core/diagrams.service';
import {
  toPublicEdgeMetadata,
  toPublicNodeMetadata,
} from './public-diagram-metadata';

@Injectable()
export class PublishingService {
  constructor(
    private readonly diagramsRepository: DiagramsRepository,
    private readonly diagramsService: DiagramsService,
    private readonly projectsService: ProjectsService,
    private readonly workspacesService: WorkspacesService,
    private readonly securityAuditService: SecurityAuditService,
  ) {}

  async publish(diagramId: string, userId: string) {
    const access = await this.diagramsService.assertEditAccess(
      diagramId,
      userId,
    );
    if (access.publicationStatus === 'PUBLISHED' && access.publicId) {
      return this.toPublication(access);
    }
    const publication = await this.securityAuditService.runWithAudit(
      {
        actorId: userId,
        action: SecurityAuditAction.DIAGRAM_PUBLISHED,
        workspaceId: access.workspaceId,
        resourceType: 'diagram',
        resourceId: diagramId,
        metadata: null,
      },
      async (transaction) => {
        const published = await this.diagramsRepository.publish(
          diagramId,
          this.createPublicId(),
          transaction,
        );
        await this.projectsService.touch(access.projectId, transaction);
        return published;
      },
    );
    return this.toPublication(publication);
  }

  async rotatePublicId(diagramId: string, userId: string) {
    const access = await this.diagramsService.assertEditAccess(
      diagramId,
      userId,
    );
    const publication = await this.securityAuditService.runWithAudit(
      {
        actorId: userId,
        action: SecurityAuditAction.DIAGRAM_PUBLIC_ID_ROTATED,
        workspaceId: access.workspaceId,
        resourceType: 'diagram',
        resourceId: diagramId,
        metadata: null,
      },
      async (transaction) => {
        const rotated = await this.diagramsRepository.publish(
          diagramId,
          this.createPublicId(),
          transaction,
        );
        await this.projectsService.touch(access.projectId, transaction);
        return rotated;
      },
    );
    return this.toPublication(publication);
  }

  async unpublish(diagramId: string, userId: string) {
    const access = await this.diagramsService.assertEditAccess(
      diagramId,
      userId,
    );
    const publication = await this.securityAuditService.runWithAudit(
      {
        actorId: userId,
        action: SecurityAuditAction.DIAGRAM_UNPUBLISHED,
        workspaceId: access.workspaceId,
        resourceType: 'diagram',
        resourceId: diagramId,
        metadata: null,
      },
      async (transaction) => {
        const unpublished = await this.diagramsRepository.unpublish(
          diagramId,
          transaction,
        );
        await this.projectsService.touch(access.projectId, transaction);
        return unpublished;
      },
    );
    return this.toPublication(publication);
  }

  async updateSettings(
    diagramId: string,
    userId: string,
    settings: { showTitle?: boolean; allowPanZoom?: boolean },
  ) {
    await this.diagramsService.assertEditAccess(diagramId, userId);
    const publication = await this.diagramsRepository.updatePublicationSettings(
      diagramId,
      settings,
    );
    return this.toPublication(publication);
  }

  async findPublishedForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);
    const diagrams = await this.diagramsRepository.findPublishedForWorkspace(
      workspaceId,
      userId,
    );
    return diagrams.map((diagram) => ({
      id: diagram.id,
      projectId: diagram.projectId,
      name: diagram.name,
      projectName: diagram.project.name,
      ...this.toPublication(diagram),
    }));
  }

  async findPublished(publicId: string, recordView = true) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(publicId)) {
      throw new NotFoundException('Published diagram not found');
    }

    const diagram = await this.diagramsRepository.findPublishedByPublicId(
      publicId,
      recordView,
    );
    if (!diagram) {
      throw new NotFoundException('Published diagram not found');
    }

    const hiddenNodeIds = new Set(
      diagram.nodes
        .filter((node) => this.isHidden(node.metadata))
        .map((node) => node.id),
    );
    let foundHiddenDescendant = true;
    while (foundHiddenDescendant) {
      foundHiddenDescendant = false;
      for (const node of diagram.nodes) {
        const parentId = this.parentId(node.metadata);
        if (
          parentId &&
          hiddenNodeIds.has(parentId) &&
          !hiddenNodeIds.has(node.id)
        ) {
          hiddenNodeIds.add(node.id);
          foundHiddenDescendant = true;
        }
      }
    }
    const visibleNodes = diagram.nodes.filter(
      (node) => !hiddenNodeIds.has(node.id),
    );
    const visibleNodeIds = new Set(visibleNodes.map((node) => node.id));
    const visibleEdges = diagram.edges.filter(
      (edge) =>
        !this.isHidden(edge.metadata) &&
        visibleNodeIds.has(edge.sourceNodeId) &&
        visibleNodeIds.has(edge.targetNodeId),
    );

    return {
      name: diagram.name,
      description: diagram.description,
      showTitle: diagram.publicShowTitle,
      allowPanZoom: diagram.publicAllowPanZoom,
      nodes: visibleNodes.map((node) => ({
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
      edges: visibleEdges.map((edge) => ({
        id: edge.id,
        sourceNodeId: edge.sourceNodeId,
        targetNodeId: edge.targetNodeId,
        label: edge.label,
        metadata: toPublicEdgeMetadata(edge.metadata),
      })),
    };
  }

  private createPublicId() {
    return randomBytes(32).toString('base64url');
  }

  private toPublication(publication: {
    publicationStatus: 'DRAFT' | 'PUBLISHED';
    publicId: string | null;
    publishedAt: Date | null;
    publicShowTitle: boolean;
    publicAllowPanZoom: boolean;
    viewCount: number;
    lastViewedAt: Date | null;
  }) {
    return {
      publicationStatus: publication.publicationStatus,
      publicId: publication.publicId,
      publishedAt: publication.publishedAt,
      showTitle: publication.publicShowTitle,
      allowPanZoom: publication.publicAllowPanZoom,
      viewCount: publication.viewCount,
      lastViewedAt: publication.lastViewedAt,
    };
  }

  private isHidden(value: unknown) {
    return (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      (value as Record<string, unknown>).hidden === true
    );
  }

  private parentId(value: unknown) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return null;
    }
    const parentId = (value as Record<string, unknown>).parentId;
    return typeof parentId === 'string' ? parentId : null;
  }
}
