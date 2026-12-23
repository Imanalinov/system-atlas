// Отвечает за HTTP-запросы пресетов блоков внутри workspace.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RequestUser } from '../../../auth/types/request-user.type';
import { UuidV7Param } from '../../../common/http/uuid-v7-param.decorator';
import { BlockPresetFavoritesService } from './block-preset-favorites.service';
import { BlockPresetsService } from './block-presets.service';
import { CreateBlockPresetDto } from './dto/create-block-preset.dto';
import { UpdateBlockPresetDto } from './dto/update-block-preset.dto';
import { BlockPresetResponseDto } from './dto/block-preset-response.dto';
import { BlockPresetCategoryResponseDto } from './dto/block-preset-category-response.dto';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('block presets')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({ description: 'Workspace or block preset not found' })
export class BlockPresetsController {
  constructor(
    private readonly blockPresetsService: BlockPresetsService,
    private readonly blockPresetFavoritesService: BlockPresetFavoritesService,
  ) {}

  @Get('workspaces/:workspaceId/block-presets')
  @ApiOperation({ summary: 'List system and workspace block presets' })
  @ApiOkResponse({ type: [BlockPresetResponseDto] })
  findManyForWorkspace(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetsService.findManyForWorkspace(
      workspaceId,
      request.user.id,
    );
  }

  @Get('workspaces/:workspaceId/block-preset-categories')
  @ApiOperation({
    summary: 'List system and workspace block preset categories',
  })
  @ApiOkResponse({ type: [BlockPresetCategoryResponseDto] })
  findCategories(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetsService.findCategoriesForWorkspace(
      workspaceId,
      request.user.id,
    );
  }

  @Post('workspaces/:workspaceId/block-presets')
  @ApiOperation({ summary: 'Create workspace block preset' })
  @ApiCreatedResponse({ type: BlockPresetResponseDto })
  create(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Body() createBlockPresetDto: CreateBlockPresetDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetsService.create(
      workspaceId,
      createBlockPresetDto,
      request.user.id,
    );
  }

  @Put('workspaces/:workspaceId/block-presets/:presetId')
  @ApiOperation({ summary: 'Update workspace block preset' })
  @ApiOkResponse({ type: BlockPresetResponseDto })
  update(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('presetId') presetId: string,
    @Body() updateBlockPresetDto: UpdateBlockPresetDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetsService.update(
      workspaceId,
      presetId,
      updateBlockPresetDto,
      request.user.id,
    );
  }

  @Delete('workspaces/:workspaceId/block-presets/:presetId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete workspace block preset' })
  @ApiNoContentResponse({ description: 'Block preset deleted' })
  remove(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('presetId') presetId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetsService.remove(
      workspaceId,
      presetId,
      request.user.id,
    );
  }

  @Put('workspaces/:workspaceId/block-presets/:presetId/favorite')
  @HttpCode(204)
  @ApiOperation({ summary: 'Mark block preset as favorite for current user' })
  @ApiNoContentResponse({ description: 'Block preset favorited' })
  addFavorite(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('presetId') presetId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetFavoritesService.add(
      workspaceId,
      presetId,
      request.user.id,
    );
  }

  @Delete('workspaces/:workspaceId/block-presets/:presetId/favorite')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove block preset from current user favorites' })
  @ApiNoContentResponse({ description: 'Block preset unfavorited' })
  removeFavorite(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('presetId') presetId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.blockPresetFavoritesService.remove(
      workspaceId,
      presetId,
      request.user.id,
    );
  }
}
