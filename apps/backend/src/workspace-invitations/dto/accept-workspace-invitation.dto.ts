// Описывает тело запроса принятия приглашения в workspace.
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class AcceptWorkspaceInvitationDto {
  @ApiProperty({ example: 'invite-token-from-email', minLength: 20 })
  @IsString()
  @MinLength(20)
  token: string;
}
