// Подмодуль diagrams: Отвечает за общие DOM-хелперы редактора.

// Пришло ли событие из поля ввода/contentEditable — такие цели хоткеи и меню не перехватывают.
export const isInputLikeTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
