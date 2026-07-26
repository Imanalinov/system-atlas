// Проверяет, что все product-resource controllers защищены access-token guard.
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { ProjectsController } from '../../core/projects/projects.controller';
import { WorkspaceInvitationsController } from '../../core/workspace-invitations/workspace-invitations.controller';
import { WorkspacesController } from '../../core/workspaces/workspaces.controller';
import { WorkspaceAccessController } from '../../core/workspaces/workspace-access.controller';
import { BlockPresetsController } from '../../directions/diagrams/block-presets/block-presets.controller';
import { DiagramsController } from '../../directions/diagrams/core/diagrams.controller';
import { PublicDiagramsController } from '../../directions/diagrams/publishing/public-diagrams.controller';
import { PublicationController } from '../../directions/diagrams/publishing/publication.controller';
import { WorkspacePublicationsController } from '../../directions/diagrams/publishing/workspace-publications.controller';
import { SystemMapController } from '../../directions/system-map/system-map.controller';

describe('resource controller access boundary', () => {
  const protectedControllers = [
    WorkspacesController,
    WorkspaceAccessController,
    ProjectsController,
    WorkspaceInvitationsController,
    DiagramsController,
    PublicationController,
    WorkspacePublicationsController,
    BlockPresetsController,
    SystemMapController,
  ];

  it.each(protectedControllers)(
    '%s requires JwtAuthGuard for every endpoint',
    (controller) => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];

      expect(guards).toContain(JwtAuthGuard);
    },
  );

  it('keeps the allowlisted published-diagram controller public', () => {
    const guards =
      Reflect.getMetadata(GUARDS_METADATA, PublicDiagramsController) ?? [];

    expect(guards).not.toContain(JwtAuthGuard);
  });
});
