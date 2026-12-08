import type { AdminQuestion, QuestionInput } from '@mot/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys';
import * as adminApi from './api';

export function useAdminQuestions() {
  return useQuery({ queryKey: queryKeys.adminQuestions, queryFn: adminApi.listQuestions });
}

export function useAdminQuestion(id: string | undefined) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: [...queryKeys.adminQuestions, id],
    queryFn: () => adminApi.getQuestion(id!),
    enabled: Boolean(id),
    // Show the copy from the list instantly if we have it, then refresh.
    initialData: () =>
      qc.getQueryData<AdminQuestion[]>(queryKeys.adminQuestions)?.find((q) => q.id === id),
  });
}

export function useSaveQuestion(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: QuestionInput) =>
      id ? adminApi.updateQuestion(id, input) : adminApi.createQuestion(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.adminQuestions }),
  });
}

export function useDeleteQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminApi.deleteQuestion,
    onSuccess: (_data, id) => {
      qc.setQueryData<AdminQuestion[]>(queryKeys.adminQuestions, (prev) =>
        prev?.filter((q) => q.id !== id),
      );
      void qc.invalidateQueries({ queryKey: queryKeys.adminQuestions });
    },
  });
}
