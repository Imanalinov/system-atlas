// Подмодуль diagrams: Отвечает за редирект старых ссылок /diagrams/:diagramId на единый editor-экран.

import { Navigate, useParams } from 'react-router-dom';

export function LegacyDiagramRedirect() {
  const { diagramId } = useParams();
  return <Navigate to={`/diagrams/editor/${diagramId}`} replace />;
}
