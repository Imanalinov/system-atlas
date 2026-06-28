// Отвечает за русский словарь. Структура ключей зеркалит en.ts.

import type { en } from './en';

export const ru: typeof en = {
  common: {
    field: {
      name: 'Имя',
      email: 'Email',
      password: 'Пароль',
      confirmPassword: 'Подтвердите пароль',
      code: 'Код',
    },
    language: {
      toggleToRu: 'Переключить на русский',
      toggleToEn: 'Переключить на английский',
    },
  },
  auth: {
    backTo: 'Вернуться ко',
    loginLink: 'входу',
    errors: {
      minPassword: 'Пароль должен быть не короче 8 символов',
      passwordMismatch: 'Пароли не совпадают',
    },
    login: {
      title: 'Вход',
      description: 'Войдите в аккаунт, чтобы продолжить работу со схемами.',
      submit: 'Войти',
      submitting: 'Входим...',
      forgotPassword: 'Забыли пароль?',
      noAccount: 'Нет аккаунта?',
      register: 'Зарегистрироваться',
      required: 'Введите email и пароль',
    },
    register: {
      title: 'Создать аккаунт',
      description: 'Заведите аккаунт, чтобы создавать и публиковать схемы.',
      submit: 'Создать аккаунт',
      submitting: 'Создаём...',
      haveAccount: 'Уже есть аккаунт?',
      login: 'Войти',
      required: 'Заполните имя, email и пароль',
    },
    confirm: {
      title: 'Подтверждение email',
      description: 'Введите код, который мы отправили на ваш email.',
      submit: 'Подтвердить email',
      submitting: 'Подтверждаем...',
      resend: 'Отправить код повторно',
      resent: 'Код отправлен повторно',
      required: 'Введите email и код',
      emailRequired: 'Введите email',
    },
    requestReset: {
      title: 'Сброс пароля',
      description: 'Укажите email — отправим код для сброса пароля.',
      submit: 'Отправить код сброса',
      submitting: 'Отправляем...',
      haveCode: 'Уже есть код?',
      emailRequired: 'Введите email',
    },
    reset: {
      title: 'Новый пароль',
      description: 'Введите код из письма и придумайте новый пароль.',
      submit: 'Установить новый пароль',
      submitting: 'Сохраняем...',
      allFields: 'Заполните все поля',
    },
  },
};
