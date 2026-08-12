// Формирует понятное представление шага Flow для списков переходов и поиска.

import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';

type FlowStepTargetPresentationOptions = {
  edge: CanvasFlowEdge;
  nodeTitles: Map<string, string>;
  defaultTitle: string;
};

export type FlowStepTargetPresentation = {
  heading: string;
  route: string;
  searchText: string;
};

export const getFlowStepTargetPresentation = ({
  edge,
  nodeTitles,
  defaultTitle,
}: FlowStepTargetPresentationOptions): FlowStepTargetPresentation => {
  const explicitTitle = edge.data?.flowTitle?.trim() || edge.data?.label?.trim();
  const sourceTitle = nodeTitles.get(edge.source) ?? edge.source;
  const targetTitle = nodeTitles.get(edge.target) ?? edge.target;
  const heading = explicitTitle
    ? `${defaultTitle} · ${explicitTitle}`
    : defaultTitle;
  const route = `${sourceTitle} → ${targetTitle}`;

  return {
    heading,
    route,
    searchText: `${heading} ${route}`,
  };
};
