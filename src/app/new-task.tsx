import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, spacing, typography, useTheme } from '@/theme';

export default function NewTaskModal() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>New task</Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>
          Phase 1 placeholder. Task creation arrives in Phase 5.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.button, { backgroundColor: colors.accent }]}
        >
          <Text style={{ color: colors.onAccent, fontWeight: '600' }}>Close</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.lg },
  title: { fontSize: typography.title.size, lineHeight: typography.title.lineHeight, fontWeight: '700' },
  note: { fontSize: typography.body.size, lineHeight: typography.body.lineHeight, textAlign: 'center' },
  button: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    minHeight: 44,
    justifyContent: 'center',
  },
});
