import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { copy } from '@/lib/copy';

import { LOGIN, loginFonts } from './loginTheme';

const dogImage = require('../../../../assets/login-dog.webp');
const DOG_RATIO = 645 / 545;
const HEARTS = 7;

export type DogMood = 'idle' | 'email' | 'password' | 'happy';

const LINE: Record<DogMood, string> = {
  idle: copy.auth.signIn.dog.hello,
  email: copy.auth.signIn.dog.email,
  password: copy.auth.signIn.dog.password,
  happy: copy.auth.signIn.dog.fetching,
};
const TILT: Record<DogMood, number> = { idle: 0, email: -5, password: 6, happy: 0 };

// With reduced motion on, Reanimated jumps to the end, where a heart is invisible.
function Heart({ index, width }: { index: number; width: number }) {
  const [spot] = useState(() => ({ left: width * (0.2 + Math.random() * 0.6), drift: Math.random() * 80 - 40 }));
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(index * 70, withTiming(1, { duration: 1300, easing: Easing.out(Easing.ease) })));
  }, [index, progress]);
  const rise = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: 1 - p,
      transform: [{ translateX: spot.drift * p }, { translateY: -140 * p }, { scale: 1 + p / 2 }],
    };
  });
  return <Animated.Text style={[styles.heart, { left: spot.left }, rise]}>♥</Animated.Text>;
}

// The dog holding the login note. It reacts to the focused field and to being petted.
export function LoginDog({ width, mood }: { width: number; mood: DogMood }) {
  const [pets, setPets] = useState(0);
  const [pet, setPet] = useState<{ mood: DogMood; line: string } | null>(null);
  // A petting line lasts until the dog has something new to react to.
  if (pet && pet.mood !== mood) setPet(null);
  const line = pet?.line ?? LINE[mood];
  const burst = `${pets}-${mood === 'happy'}`;
  const breath = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    breath.set(withRepeat(withTiming(-4, { duration: 1600, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [breath]);
  useEffect(() => {
    tilt.set(withTiming(TILT[mood], { duration: 400 }));
  }, [mood, tilt]);
  const pose = useAnimatedStyle(() => ({
    transform: [{ translateY: breath.get() }, { rotate: `${tilt.get()}deg` }],
  }));

  return (
    <View pointerEvents="box-none" style={styles.art}>
      <Animated.View key={line} entering={ZoomIn.duration(350)} style={styles.bubble}>
        <Text accessibilityLiveRegion="polite" style={styles.line}>
          {line}
        </Text>
        <View style={styles.tail} />
      </Animated.View>
      <Animated.View entering={FadeInDown.duration(600)} style={{ marginBottom: width * -0.155 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.auth.signIn.dog.pet}
          onPress={() => {
            const lines = copy.auth.signIn.dog.petted;
            setPets((count) => count + 1);
            setPet({ mood, line: lines[Math.floor(Math.random() * lines.length)] });
          }}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Animated.Image
            source={dogImage}
            accessibilityIgnoresInvertColors
            style={[{ width, height: width / DOG_RATIO }, styles.dog, pose]}
          />
        </Pressable>
        {pets > 0 || mood === 'happy' ? (
          <View
            key={burst}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={StyleSheet.absoluteFill}
          >
            {Array.from({ length: HEARTS }, (_, index) => (
              <Heart key={index} index={index} width={width} />
            ))}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', gap: 12, zIndex: 1 },
  bubble: { backgroundColor: LOGIN.bubble, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 18 },
  line: { fontFamily: loginFonts.black, fontSize: 16, lineHeight: 22, color: LOGIN.text, textAlign: 'center' },
  tail: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    width: 16,
    height: 16,
    marginLeft: -8,
    backgroundColor: LOGIN.bubble,
    transform: [{ rotate: '45deg' }],
  },
  dog: { filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.27))' },
  pressed: { transform: [{ scale: 0.93 }] },
  heart: { position: 'absolute', top: '45%', color: LOGIN.heart, fontSize: 26 },
});
