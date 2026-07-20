// Подмодуль diagrams: Отвечает за контекст редактируемости canvas: даёт нодам знать, доступно ли редактирование (ресайз и т.п.).

import { createContext, useContext } from 'react';

const EditableContext = createContext<boolean>(true);

export const EditableProvider = EditableContext.Provider;

export const useCanvasEditable = () => useContext(EditableContext);
