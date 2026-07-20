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

  private createPublicId() {
    return randomBytes(32).toString('base64url');
  }
}
