// Описывает тело запроса создания workspace.
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';

export class CreateWorkspaceDto {
  @ApiProperty({ example: 'Personal Workspace', minLength: 1, maxLength: 80 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;
}
