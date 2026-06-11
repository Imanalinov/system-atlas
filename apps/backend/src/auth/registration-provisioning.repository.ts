// Отвечает за транзакционное создание пользователя и стартового workspace.
import { Injectable } from '@nestjs/common';
import { WorkspaceRole } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RegistrationProvisioningRepository {
  constructor(private readonly prisma: PrismaService) {}

  createUserWithPersonalWorkspace(data: {
    email: string;
    name: string;
    passwordHash: string;
    workspaceName: string;
  }) {
    return this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          email: data.email,
          name: data.name,
          passwordHash: data.passwordHash,
        },
      });

      await transaction.workspace.create({
        data: {
          name: data.workspaceName,
          ownerId: user.id,
          members: {
            create: {
              userId: user.id,
              role: WorkspaceRole.OWNER,
            },
          },
        },
      });

      return user;
    });
  }
}
