// Подмодуль diagrams: Отвечает за общие DOM-хелперы редактора.

// Пришло ли событие из поля ввода/contentEditable — такие цели хоткеи и меню не перехватывают.
export const isInputLikeTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

// Диалог, меню или открытый список сами обрабатывают клавиши, пока фокус внутри них.
export const isOverlayTarget = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(OVERLAY_SELECTOR) !== null;

// Закрытый Select открывается стрелками: они не должны двигать выбранный блок.
export const isSelectTrigger = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[role="combobox"]') !== null;
