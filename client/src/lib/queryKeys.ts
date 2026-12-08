export const queryKeys = {
  activeAttempt: ['attempts', 'active'] as const,
  result: (attemptId: string) => ['attempts', 'result', attemptId] as const,
  history: ['attempts', 'history'] as const,
  adminQuestions: ['admin', 'questions'] as const,
};
