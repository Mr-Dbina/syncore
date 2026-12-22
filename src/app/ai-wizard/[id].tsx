import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { usePreventRemove, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog, useToast } from '@/components/overlays';
import { AppButton, AppText, ErrorState, IconButton, Skeleton, SkeletonBlock, TextField } from '@/components/ui';
import { generateBreakdown, generateQuestions, type AiAnswer, type AiQuestion } from '@/features/ai/aiService';
import { useAuth } from '@/features/auth/AuthProvider';
import { withDogContext } from '@/features/projects/dog';
import { getProject } from '@/features/projects/projectService';
import { getTask, saveGeneratedSubtasks } from '@/features/tasks/taskService';
import type { AiSubtaskInput } from '@/features/tasks/taskRules';
import { copy, fmt } from '@/lib/copy';
import { todayLocalDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { radius, spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

const CUSTOM = 'custom';
const ADVANCE_MS = 250;

type Phase =
  'loadingQuestions' | 'questionsError' | 'answering' | 'loadingBreakdown' | 'breakdownError' | 'saving' | 'saveError';

interface Answer {
  optionId: string;
  custom: string;
}

// AI-specific Worker errors carry their own copy (daily limit, busy); everything else uses the screen copy.
function errorBody(error: unknown, fallback: string): string {
  const appError = toAppError(error);
  return appError.code.startsWith('AI_') ? appError.message : fallback;
}

// SCR-10: five questions, then API-3, then OP-9. Nothing is written to the task before the save step.
export default function AiWizardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { user } = useAuth();
  const uid = user?.uid;
  const [phase, setPhase] = useState<Phase>('loadingQuestions');
  const [errorText, setErrorText] = useState('');
  const [questions, setQuestions] = useState<AiQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [advancing, setAdvancing] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const taskRef = useRef<Task | null>(null);
  const resultRef = useRef<AiSubtaskInput[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);

  const hasAnswers = Object.keys(answers).length > 0;
  const disablePrevention = usePreventRemove(
    !leaving && (phase === 'saving' || (phase === 'answering' && hasAnswers)),
    () => {
      if (phase !== 'saving') setConfirmClose(true);
    },
  );

  const stopWork = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  // Navigation runs after the render that turned prevention off.
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving, router]);

  const leave = () => {
    stopWork();
    disablePrevention();
    setLeaving(true);
  };

  useEffect(() => stopWork, [stopWork]);

  const loadQuestions = useCallback(async () => {
    if (!uid) return;
    stopWork();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      let task = taskRef.current;
      if (!task) {
        const stored = await getTask(uid, id);
        if (!stored) throw new Error('missing task');
        // Dog details only improve the questions, so a failed read never blocks the wizard.
        const project = stored.projectId ? await getProject(uid, stored.projectId).catch(() => null) : null;
        if (controller.signal.aborted) return;
        task = withDogContext(stored, project, todayLocalDate());
      }
      taskRef.current = task;
      setTaskTitle(task.title);
      const loaded = await generateQuestions(task, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setQuestions(loaded);
      setIndex(0);
      setAnswers({});
      setPhase('answering');
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorText(errorBody(error, copy.ai.wizard.questionsError.body));
      setPhase('questionsError');
    }
  }, [uid, id, stopWork]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const answerText = (question: AiQuestion): string => {
    const answer = answers[question.id];
    if (!answer) return '';
    if (answer.optionId === CUSTOM) return answer.custom.trim();
    return question.options.find((option) => option.id === answer.optionId)?.label ?? '';
  };

  const save = async (items: AiSubtaskInput[]) => {
    if (!user) return;
    setPhase('saving');
    try {
      await saveGeneratedSubtasks(user.uid, id, items, () => Crypto.randomUUID());
      toast.show(copy.toast.checklistSaved);
      leave();
    } catch {
      setPhase('saveError');
    }
  };

  const build = async () => {
    const task = taskRef.current;
    if (!task || busyRef.current) return;
    const list: AiAnswer[] = questions.map((question) => ({
      questionId: question.id,
      prompt: question.prompt,
      answer: answerText(question),
    }));
    if (list.some((item) => item.answer.length === 0)) return;
    busyRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase('loadingBreakdown');
    try {
      const items = await generateBreakdown(task, list, { signal: controller.signal });
      if (controller.signal.aborted) return;
      resultRef.current = items;
      await save(items);
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorText(errorBody(error, copy.ai.wizard.breakdownError.body));
      setPhase('breakdownError');
    } finally {
      busyRef.current = false;
    }
  };

  const retrySave = async () => {
    if (!resultRef.current || busyRef.current) return;
    busyRef.current = true;
    try {
      await save(resultRef.current);
    } finally {
      busyRef.current = false;
    }
  };

  const close = () => {
    if (phase === 'saving') return;
    if (phase === 'answering' && hasAnswers) {
      setConfirmClose(true);
      return;
    }
    leave();
  };

  const question = questions[index];
  const current = question ? answers[question.id] : undefined;
  const isLast = index === questions.length - 1;
  const customChosen = current?.optionId === CUSTOM;
  const canContinue = Boolean(question && answerText(question).length > 0);

  const choose = (optionId: string) => {
    if (!question || advancing) return;
    setCustomError(null);
    setAnswers((all) => ({ ...all, [question.id]: { optionId, custom: all[question.id]?.custom ?? '' } }));
    if (optionId === CUSTOM || isLast) return;
    setAdvancing(true);
    advanceTimer.current = setTimeout(() => {
      advanceTimer.current = null;
      setAdvancing(false);
      setIndex((value) => Math.min(value + 1, questions.length - 1));
    }, ADVANCE_MS);
  };

  const next = () => {
    if (!question) return;
    if (!canContinue) {
      setCustomError(copy.ai.wizard.customRequired);
      return;
    }
    if (isLast) void build();
    else setIndex(index + 1);
  };

  const back = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
    setAdvancing(false);
    setCustomError(null);
    setIndex((value) => Math.max(0, value - 1));
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.flex}>
        {phase === 'answering' && question ? (
          <>
            <AppText variant="caption" muted accessibilityRole="header">
              {fmt(copy.ai.wizard.step, { n: index + 1 })}
            </AppText>
            <View style={styles.segments} importantForAccessibility="no-hide-descendants">
              {questions.map((item, position) => (
                <View
                  key={item.id}
                  style={[styles.segment, { backgroundColor: position <= index ? colors.accent : colors.border }]}
                />
              ))}
            </View>
          </>
        ) : null}
        {taskTitle ? (
          <AppText variant="bodySmall" muted numberOfLines={1}>
            {taskTitle}
          </AppText>
        ) : null}
      </View>
      <IconButton icon="close" label={copy.action.close} onPress={close} disabled={phase === 'saving'} />
    </View>
  );

  let body;
  if (phase === 'loadingQuestions') {
    body = (
      <Skeleton label={copy.ai.wizard.loadingQuestions}>
        <AppText variant="body" muted>
          {copy.ai.wizard.loadingQuestions}
        </AppText>
        <SkeletonBlock height={28} width="80%" />
        <SkeletonBlock height={56} />
        <SkeletonBlock height={56} />
        <SkeletonBlock height={56} />
      </Skeleton>
    );
  } else if (phase === 'loadingBreakdown' || phase === 'saving') {
    const label = phase === 'saving' ? copy.ai.wizard.saving : copy.ai.wizard.loadingBreakdown;
    body = (
      <Skeleton label={label}>
        <AppText variant="h3">{label}</AppText>
        <AppText variant="bodySmall" muted>
          {copy.ai.wizard.loadingBreakdownSub}
        </AppText>
        <SkeletonBlock height={48} />
        <SkeletonBlock height={48} />
        <SkeletonBlock height={48} />
      </Skeleton>
    );
  } else if (phase === 'questionsError') {
    body = (
      <ErrorState
        title={copy.ai.wizard.questionsError.title}
        body={errorText}
        onRetry={() => {
          setPhase('loadingQuestions');
          void loadQuestions();
        }}
        secondaryLabel={copy.ai.wizard.questionsError.back}
        onSecondary={leave}
      />
    );
  } else if (phase === 'breakdownError') {
    body = (
      <ErrorState
        title={copy.ai.wizard.breakdownError.title}
        body={errorText}
        onRetry={() => void build()}
        secondaryLabel={copy.ai.wizard.breakdownError.back}
        onSecondary={leave}
      />
    );
  } else if (phase === 'saveError') {
    body = (
      <View style={styles.saveError}>
        <ErrorState
          title={copy.ai.wizard.saveError.title}
          body={copy.ai.wizard.saveError.body}
          onRetry={() => void retrySave()}
          secondaryLabel={copy.ai.wizard.saveError.discard}
          onSecondary={leave}
        />
      </View>
    );
  } else if (question) {
    const options = [...question.options, { id: CUSTOM, label: copy.ai.wizard.customOption }];
    body = (
      <View style={styles.question}>
        <AppText variant="h2" accessibilityRole="header">
          {question.prompt}
        </AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel={question.prompt} style={styles.options}>
          {options.map((option) => {
            const selected = current?.optionId === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityHint={copy.ai.wizard.selectHint}
                accessibilityState={{ selected, disabled: advancing }}
                disabled={advancing}
                onPress={() => choose(option.id)}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? colors.accentSoft : colors.surface,
                    borderColor: selected ? colors.accent : colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.radio,
                    {
                      borderColor: selected ? colors.accent : colors.borderStrong,
                      backgroundColor: selected ? colors.accent : 'transparent',
                    },
                  ]}
                >
                  {selected ? <Ionicons name="checkmark" size={14} color={colors.onAccent} /> : null}
                </View>
                {option.id === CUSTOM ? <Ionicons name="create-outline" size={18} color={colors.textMuted} /> : null}
                <AppText variant="body" style={styles.flex}>
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {customChosen ? (
          <TextField
            label={copy.ai.wizard.customPlaceholder}
            value={current?.custom ?? ''}
            maxLength={120}
            counterFrom={0}
            helper={copy.ai.wizard.customHelper}
            error={customError}
            onChangeText={(custom) => {
              setCustomError(null);
              setAnswers((all) => ({ ...all, [question.id]: { optionId: CUSTOM, custom } }));
            }}
            inputProps={{ autoFocus: true, placeholder: copy.ai.wizard.customPlaceholder }}
          />
        ) : null}
        <View style={styles.footer}>
          {index > 0 ? (
            <AppButton label={copy.ai.wizard.back} variant="ghost" icon="chevron-back" onPress={back} />
          ) : null}
          {customChosen || isLast ? (
            <AppButton
              label={isLast ? copy.ai.wizard.build : copy.ai.wizard.next}
              onPress={next}
              disabled={!canContinue}
              style={styles.flex}
            />
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        {header}
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirmClose}
        title={copy.ai.wizard.closeConfirm.title}
        body={copy.ai.wizard.closeConfirm.body}
        confirmLabel={copy.ai.wizard.closeConfirm.stop}
        cancelLabel={copy.ai.wizard.closeConfirm.keepGoing}
        destructive
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => {
          setConfirmClose(false);
          leave();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  segments: { flexDirection: 'row', gap: spacing.xs, marginVertical: spacing.xs },
  segment: { flex: 1, height: 4, borderRadius: radius.pill },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  question: { gap: spacing.lg },
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  saveError: { gap: spacing.md },
});
