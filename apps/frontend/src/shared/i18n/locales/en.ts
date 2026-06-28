// Отвечает за английский словарь (язык по умолчанию). Источник типов для i18next.

export const en = {
  common: {
    field: {
      name: 'Name',
      email: 'Email',
      password: 'Password',
      confirmPassword: 'Confirm password',
      code: 'Code',
    },
    language: {
      toggleToRu: 'Switch to Russian',
      toggleToEn: 'Switch to English',
    },
  },
  auth: {
    backTo: 'Back to',
    loginLink: 'login',
    errors: {
      minPassword: 'Password must be at least 8 characters',
      passwordMismatch: 'Passwords do not match',
    },
    login: {
      title: 'Sign in',
      description: 'Sign in to your account to keep working with diagrams.',
      submit: 'Sign in',
      submitting: 'Signing in...',
      forgotPassword: 'Forgot password?',
      noAccount: 'No account?',
      register: 'Register',
      required: 'Enter email and password',
    },
    register: {
      title: 'Create account',
      description: 'Create an account to build and publish diagrams.',
      submit: 'Create account',
      submitting: 'Creating...',
      haveAccount: 'Have an account?',
      login: 'Login',
      required: 'Fill in name, email and password',
    },
    confirm: {
      title: 'Confirm email',
      description: 'Enter the code we sent to your email.',
      submit: 'Confirm email',
      submitting: 'Confirming...',
      resend: 'Resend code',
      resent: 'Code sent again',
      required: 'Enter email and code',
      emailRequired: 'Enter email',
    },
    requestReset: {
      title: 'Reset password',
      description: 'Enter your email and we will send a password reset code.',
      submit: 'Send reset code',
      submitting: 'Sending...',
      haveCode: 'Already have a code?',
      emailRequired: 'Enter email',
    },
    reset: {
      title: 'New password',
      description: 'Enter the code from the email and set a new password.',
      submit: 'Set new password',
      submitting: 'Saving...',
      allFields: 'Fill in all fields',
    },
  },
};
