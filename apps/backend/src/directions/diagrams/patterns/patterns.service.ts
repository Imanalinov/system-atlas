// Отдаёт версионированный каталог системных паттернов диаграмм.

import { Injectable } from '@nestjs/common';
import { listDiagramTemplates } from './data/diagram-templates';

@Injectable()
export class PatternsService {
  list() {
    return listDiagramTemplates().map((pattern) => ({
      key: pattern.key,
      name: pattern.name,
      version: pattern.version,
      description: pattern.description,
      nodes: pattern.nodes,
      edges: pattern.edges,
    }));
  }
}
