import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type LetterItem = {
  upper: string;
  lower: string;
  spoken: string;
  color: string;
  borderColor: string;
  shadowColor: string;
  blobColor: string;
};

const LETTERS: readonly LetterItem[] = [
  {
    upper: 'E',
    lower: 'e',
    spoken: 'e',
    color: '#FF477E',
    borderColor: '#FFD1E0',
    shadowColor: '#FFC947',
    blobColor: '#FFE1EB',
  },
  {
    upper: 'L',
    lower: 'l',
    spoken: 'le',
    color: '#2563EB',
    borderColor: '#BFDBFE',
    shadowColor: '#7DD3FC',
    blobColor: '#DBEAFE',
  },
  {
    upper: 'A',
    lower: 'a',
    spoken: 'a',
    color: '#10B981',
    borderColor: '#A7F3D0',
    shadowColor: '#FDE047',
    blobColor: '#D1FAE5',
  },
  {
    upper: 'T',
    lower: 't',
    spoken: 'te',
    color: '#F97316',
    borderColor: '#FED7AA',
    shadowColor: '#FDBA74',
    blobColor: '#FFEDD5',
  },
];

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export default function App() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentLetter = LETTERS[currentIndex];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === LETTERS.length - 1;

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearResetTimer();
      Speech.stop().catch(() => {});
    };
  }, [clearResetTimer]);

  const animateLetter = useCallback(() => {
    scaleAnim.stopAnimation();
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1.1,
        friction: 4,
        tension: 140,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        tension: 120,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [scaleAnim]);

  const speakLetter = useCallback(
    async (letter: LetterItem) => {
      animateLetter();
      clearResetTimer();
      setIsSpeaking(true);

      // Fallback reset in case a platform/browser does not emit TTS completion callbacks.
      resetTimerRef.current = setTimeout(() => {
        setIsSpeaking(false);
        resetTimerRef.current = null;
      }, 1500);

      try {
        await Speech.stop();
        Speech.speak(letter.spoken, {
          language: 'tr-TR',
          rate: 0.85,
          pitch: 1.05,
          onDone: () => {
            clearResetTimer();
            setIsSpeaking(false);
          },
          onStopped: () => {
            clearResetTimer();
            setIsSpeaking(false);
          },
          onError: () => {
            clearResetTimer();
            setIsSpeaking(false);
          },
        });
      } catch {
        clearResetTimer();
        setIsSpeaking(false);
      }
    },
    [animateLetter, clearResetTimer],
  );

  const handleListenPress = useCallback(() => {
    void speakLetter(currentLetter);
  }, [currentLetter, speakLetter]);

  const handlePrevious = useCallback(() => {
    if (currentIndex === 0) return;
    const nextIndex = currentIndex - 1;
    setCurrentIndex(nextIndex);
    void speakLetter(LETTERS[nextIndex]);
  }, [currentIndex, speakLetter]);

  const handleNext = useCallback(() => {
    if (currentIndex === LETTERS.length - 1) return;
    const nextIndex = currentIndex + 1;
    setCurrentIndex(nextIndex);
    void speakLetter(LETTERS[nextIndex]);
  }, [currentIndex, speakLetter]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View
        style={[
          styles.bgBlob,
          styles.bgBlobTopLeft,
          { backgroundColor: currentLetter.blobColor },
        ]}
        pointerEvents="none"
      />
      <View
        style={[styles.bgBlob, styles.bgBlobBottomRight]}
        pointerEvents="none"
      />
      <View style={[styles.bgBlob, styles.bgBlobMidRight]} pointerEvents="none" />

      <View style={styles.content}>
        <View style={styles.dotsRow} accessible accessibilityLabel={`${currentIndex + 1} / ${LETTERS.length}`}>
          {LETTERS.map((item, idx) => (
            <View
              key={item.upper}
              style={[
                styles.dot,
                idx === currentIndex && [
                  styles.dotActive,
                  { backgroundColor: currentLetter.color },
                ],
              ]}
            />
          ))}
        </View>

        <Pressable
          onPress={handleListenPress}
          accessibilityRole="button"
          accessibilityLabel={`${currentLetter.upper} ${currentLetter.lower} harfi, sesi dinlemek için dokunun`}
          style={({ pressed }) => [
            styles.letterCard,
            {
              borderColor: currentLetter.borderColor,
              shadowColor: currentLetter.color,
            },
            pressed && styles.letterCardPressed,
          ]}
        >
          <Animated.View
            style={[styles.letterPair, { transform: [{ scale: scaleAnim }] }]}
          >
            <Text
              style={[
                styles.letterText,
                {
                  color: currentLetter.color,
                  textShadowColor: currentLetter.shadowColor,
                },
              ]}
              selectable={false}
            >
              {currentLetter.upper}
            </Text>
            <Text
              style={[
                styles.letterText,
                {
                  color: currentLetter.color,
                  textShadowColor: currentLetter.shadowColor,
                },
              ]}
              selectable={false}
            >
              {currentLetter.lower}
            </Text>
          </Animated.View>
        </Pressable>

        <Pressable
          onPress={handleListenPress}
          accessibilityRole="button"
          accessibilityLabel="Sesi Dinle"
          accessibilityState={{ busy: isSpeaking }}
          style={({ pressed }) => [
            styles.listenButton,
            isSpeaking && styles.listenButtonActive,
            pressed && styles.listenButtonPressed,
          ]}
        >
          <Ionicons
            name={isSpeaking ? 'volume-high' : 'volume-medium'}
            size={30}
            color="#FFFFFF"
          />
          <Text style={styles.listenButtonText}>Sesi Dinle</Text>
        </Pressable>

        <View style={styles.navRow}>
          <Pressable
            onPress={handlePrevious}
            disabled={isFirst}
            accessibilityRole="button"
            accessibilityLabel="Önceki harf"
            accessibilityState={{ disabled: isFirst }}
            style={({ pressed }) => [
              styles.navButton,
              isFirst && styles.navButtonDisabled,
              pressed && !isFirst && styles.navButtonPressed,
            ]}
          >
            <Ionicons name="chevron-back" size={24} color="#1E293B" />
            <Text style={styles.navButtonText}>Önceki</Text>
          </Pressable>

          <Pressable
            onPress={handleNext}
            disabled={isLast}
            accessibilityRole="button"
            accessibilityLabel="Sonraki harf"
            accessibilityState={{ disabled: isLast }}
            style={({ pressed }) => [
              styles.navButton,
              isLast && styles.navButtonDisabled,
              pressed && !isLast && styles.navButtonPressed,
            ]}
          >
            <Text style={styles.navButtonText}>Sonraki</Text>
            <Ionicons name="chevron-forward" size={24} color="#1E293B" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bgBlob: {
    position: 'absolute',
    borderRadius: 999,
  },
  bgBlobTopLeft: {
    width: 280,
    height: 280,
    top: -90,
    left: -90,
    opacity: 0.75,
  },
  bgBlobBottomRight: {
    width: 300,
    height: 300,
    backgroundColor: '#DBEAFE',
    bottom: -110,
    right: -80,
    opacity: 0.85,
  },
  bgBlobMidRight: {
    width: 140,
    height: 140,
    backgroundColor: '#FEF3C7',
    top: '22%',
    right: -50,
    opacity: 0.9,
  },
  content: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 28,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 28,
  },
  letterCard: {
    width: '100%',
    height: 224,
    borderRadius: 44,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  letterCardPressed: {
    transform: [{ scale: 0.97 }],
  },
  letterPair: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 24,
  },
  letterText: {
    fontSize: 128,
    lineHeight: 156,
    fontWeight: '900',
    textShadowOffset: { width: 4, height: 4 },
    textShadowRadius: 0,
    includeFontPadding: false,
  },
  listenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    width: '100%',
    maxWidth: 280,
    paddingVertical: 19,
    paddingHorizontal: 32,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    borderBottomWidth: 6,
    borderBottomColor: '#1D4ED8',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  listenButtonActive: {
    backgroundColor: '#10B981',
    borderBottomColor: '#059669',
    shadowColor: '#10B981',
  },
  listenButtonPressed: {
    transform: [{ translateY: 4 }],
    borderBottomWidth: 2,
    shadowOpacity: 0.12,
  },
  listenButtonText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    width: '100%',
  },
  navButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderBottomWidth: 5,
    borderBottomColor: '#CBD5E1',
  },
  navButtonPressed: {
    transform: [{ translateY: 3 }],
    borderBottomWidth: 2,
  },
  navButtonDisabled: {
    opacity: 0.45,
  },
  navButtonText: {
    color: '#1E293B',
    fontSize: 18,
    fontWeight: '700',
  },
});
