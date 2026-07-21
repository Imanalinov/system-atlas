// Управляет публикацией, ротацией public id и безопасной публичной выдачей диаграммы.

import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { ProjectsService } from '../../../core/projects/projects.service';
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
  ) {}

  async publish(diagramId: string, userId: string) {
    const access = await this.diagramsService.assertEditAccess(
      diagramId,
      userId,
    );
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
    const access = await this.diagramsService.assertEditAccess(
      diagramId,
      userId,
    );
    const publication = await this.diagramsRepository.publish(
      diagramId,
      this.createPublicId(),
    );
    await this.projectsService.touch(access.projectId);
    return publication;
  }

  async unpublish(diagramId: string, userId: string) {
    const access = await this.diagramsService.assertEditAccess(
      diagramId,
      userId,
    );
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
