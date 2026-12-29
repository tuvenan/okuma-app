import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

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

type TabKey = 'harfler' | 'heceler' | 'yazma';

type SyllableItem = {
  text: string;
  color: string;
  borderColor: string;
  shadowColor: string;
  blobColor: string;
  bgTint: string;
};

const SYLLABLES: readonly SyllableItem[] = [
  {
    text: 'el',
    color: '#FF477E',
    borderColor: '#FFD1E0',
    shadowColor: '#FFC947',
    blobColor: '#FFE1EB',
    bgTint: '#FFF1F5',
  },
  {
    text: 'al',
    color: '#2563EB',
    borderColor: '#BFDBFE',
    shadowColor: '#7DD3FC',
    blobColor: '#DBEAFE',
    bgTint: '#EFF6FF',
  },
  {
    text: 'at',
    color: '#10B981',
    borderColor: '#A7F3D0',
    shadowColor: '#FDE047',
    blobColor: '#D1FAE5',
    bgTint: '#ECFDF5',
  },
  {
    text: 'et',
    color: '#F97316',
    borderColor: '#FED7AA',
    shadowColor: '#FDBA74',
    blobColor: '#FFEDD5',
    bgTint: '#FFF7ED',
  },
  {
    text: 'ela',
    color: '#8B5CF6',
    borderColor: '#DDD6FE',
    shadowColor: '#C4B5FD',
    blobColor: '#EDE9FE',
    bgTint: '#F5F3FF',
  },
  {
    text: 'lale',
    color: '#0D9488',
    borderColor: '#99F6E4',
    shadowColor: '#5EEAD4',
    blobColor: '#CCFBF1',
    bgTint: '#F0FDFA',
  },
];

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

type StrokePath = {
  id: number;
  d: string;
  color: string;
};

const STROKE_COLORS = ['#FF477E', '#2563EB', '#10B981', '#F97316', '#8B5CF6'];

const WEB_CANVAS_STYLE: ViewStyle | null =
  Platform.OS === 'web'
    ? ({
        touchAction: 'none',
        userSelect: 'none',
        cursor: 'crosshair',
      } as unknown as ViewStyle)
    : null;

function buildSvgPath(points: readonly { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.1).toFixed(1)} ${(p.y + 0.1).toFixed(1)}`;
  }
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

function WritingTab() {
  const [selectedLetterIndex, setSelectedLetterIndex] = useState(0);
  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokePath | null>(null);
  const [congratsMessage, setCongratsMessage] = useState<string | null>(null);
  const congratsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedLetter = LETTERS[selectedLetterIndex];

  const clearCongratsTimer = useCallback(() => {
    if (congratsTimerRef.current) {
      clearTimeout(congratsTimerRef.current);
      congratsTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearCongratsTimer();
    };
  }, [clearCongratsTimer]);

  const [{ panResponder, resetCounter }] = useState(() => {
    let originX = 0;
    let originY = 0;
    let nextId = 1;
    let activePoints: { x: number; y: number }[] = [];
    let activeColor = STROKE_COLORS[0];
    let currentId = 0;

    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY, pageX, pageY } = evt.nativeEvent;
        originX = pageX - locationX;
        originY = pageY - locationY;
        currentId = nextId++;
        activeColor = STROKE_COLORS[(currentId - 1) % STROKE_COLORS.length];
        activePoints = [{ x: locationX, y: locationY }];
        setActiveStroke({
          id: currentId,
          d: buildSvgPath(activePoints),
          color: activeColor,
        });
      },
      onPanResponderMove: (evt) => {
        if (activePoints.length === 0) return;
        const { pageX, pageY } = evt.nativeEvent;
        activePoints.push({ x: pageX - originX, y: pageY - originY });
        setActiveStroke({
          id: currentId,
          d: buildSvgPath(activePoints),
          color: activeColor,
        });
      },
      onPanResponderRelease: () => {
        if (activePoints.length > 0) {
          const finished: StrokePath = {
            id: currentId,
            d: buildSvgPath(activePoints),
            color: activeColor,
          };
          setStrokes((prev) => [...prev, finished]);
        }
        activePoints = [];
        setActiveStroke(null);
      },
      onPanResponderTerminate: () => {
        if (activePoints.length > 0) {
          const finished: StrokePath = {
            id: currentId,
            d: buildSvgPath(activePoints),
            color: activeColor,
          };
          setStrokes((prev) => [...prev, finished]);
        }
        activePoints = [];
        setActiveStroke(null);
      },
    });

    return {
      panResponder: responder,
      resetCounter: () => {
        activePoints = [];
        nextId = 1;
      },
    };
  });

  const hasDrawing = strokes.length > 0 || activeStroke !== null;

  const handleClear = useCallback(() => {
    clearCongratsTimer();
    setCongratsMessage(null);
    resetCounter();
    setActiveStroke(null);
    setStrokes([]);
  }, [clearCongratsTimer, resetCounter]);

  const handleSelectLetter = useCallback(
    (index: number) => {
      if (index === selectedLetterIndex) return;
      clearCongratsTimer();
      setCongratsMessage(null);
      resetCounter();
      setActiveStroke(null);
      setStrokes([]);
      Speech.stop().catch(() => {});
      setSelectedLetterIndex(index);
    },
    [clearCongratsTimer, resetCounter, selectedLetterIndex],
  );

  const handleComplete = useCallback(async () => {
    clearCongratsTimer();
    setCongratsMessage(`Harika! ${selectedLetter.upper} harfini tamamladın.`);
    congratsTimerRef.current = setTimeout(() => {
      setCongratsMessage(null);
      congratsTimerRef.current = null;
    }, 3500);

    try {
      await Speech.stop();
      Speech.speak('Harika!', {
        language: 'tr-TR',
        rate: 0.9,
        pitch: 1.1,
      });
    } catch {
      // Ignore TTS failures on platforms without available voices.
    }
  }, [clearCongratsTimer, selectedLetter.upper]);

  return (
    <View style={styles.content}>
      <View style={styles.writingSelectorRow}>
        {LETTERS.map((item, idx) => {
          const isSelected = idx === selectedLetterIndex;
          return (
            <Pressable
              key={item.upper}
              onPress={() => handleSelectLetter(idx)}
              accessibilityRole="button"
              accessibilityLabel={`${item.upper} harfini seç`}
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.writingLetterOption,
                {
                  borderColor: isSelected ? item.color : item.borderColor,
                  borderBottomColor: isSelected ? item.color : item.borderColor,
                  backgroundColor: isSelected ? item.color : '#FFFFFF',
                },
                pressed && styles.writingLetterOptionPressed,
              ]}
            >
              <Text
                style={[
                  styles.writingLetterOptionText,
                  { color: isSelected ? '#FFFFFF' : item.color },
                ]}
                selectable={false}
              >
                {item.upper}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View
        style={[styles.writingCanvas, WEB_CANVAS_STYLE]}
        {...panResponder.panHandlers}
        accessibilityLabel={`${selectedLetter.upper} harfi yazma alanı`}
      >
        <View style={styles.writingGuideLayer} pointerEvents="none">
          <Text style={styles.writingGuideLetter} selectable={false}>
            {selectedLetter.upper}
          </Text>
        </View>

        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            {strokes.map((stroke) => (
              <Path
                key={stroke.id}
                d={stroke.d}
                stroke={stroke.color}
                strokeWidth={14}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
            {activeStroke ? (
              <Path
                d={activeStroke.d}
                stroke={activeStroke.color}
                strokeWidth={14}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ) : null}
          </Svg>
        </View>
      </View>

      <View style={styles.writingActionsRow}>
        <Pressable
          onPress={handleClear}
          disabled={!hasDrawing}
          accessibilityRole="button"
          accessibilityLabel="Temizle"
          accessibilityState={{ disabled: !hasDrawing }}
          style={({ pressed }) => [
            styles.writingActionButton,
            styles.clearButton,
            !hasDrawing && styles.clearButtonDisabled,
            pressed && hasDrawing && styles.clearButtonPressed,
          ]}
        >
          <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
          <Text style={styles.clearButtonText}>Temizle</Text>
        </Pressable>

        <Pressable
          onPress={handleComplete}
          disabled={!hasDrawing}
          accessibilityRole="button"
          accessibilityLabel="Tamamladım"
          accessibilityState={{ disabled: !hasDrawing }}
          style={({ pressed }) => [
            styles.writingActionButton,
            styles.completeButton,
            !hasDrawing && styles.clearButtonDisabled,
            pressed && hasDrawing && styles.clearButtonPressed,
          ]}
        >
          <Ionicons name="checkmark-circle-outline" size={22} color="#FFFFFF" />
          <Text style={styles.clearButtonText}>Tamamladım</Text>
        </Pressable>
      </View>

      <View style={styles.congratsSlot}>
        {congratsMessage ? (
          <View style={styles.congratsBanner} accessibilityLiveRegion="polite">
            <Ionicons name="star" size={20} color="#F59E0B" />
            <Text style={styles.congratsText}>{congratsMessage}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('harfler');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedSyllableIndex, setSelectedSyllableIndex] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentLetter = LETTERS[currentIndex];
  const currentSyllable = SYLLABLES[selectedSyllableIndex];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === LETTERS.length - 1;
  const activeBlobColor =
    activeTab === 'harfler'
      ? currentLetter.blobColor
      : activeTab === 'heceler'
        ? currentSyllable.blobColor
        : '#FFE1EB';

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

  const speakText = useCallback(
    async (text: string) => {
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
        Speech.speak(text, {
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

  const speakLetter = useCallback(
    async (letter: LetterItem) => {
      await speakText(letter.spoken);
    },
    [speakText],
  );

  const handleTabChange = useCallback(
    (tab: TabKey) => {
      if (tab === activeTab) return;
      clearResetTimer();
      setIsSpeaking(false);
      Speech.stop().catch(() => {});
      setActiveTab(tab);
    },
    [activeTab, clearResetTimer],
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

  const handleSyllablePress = useCallback(
    (index: number) => {
      setSelectedSyllableIndex(index);
      void speakText(SYLLABLES[index].text);
    },
    [speakText],
  );

  const handleSyllableListenPress = useCallback(() => {
    void speakText(currentSyllable.text);
  }, [currentSyllable, speakText]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View
        style={[
          styles.bgBlob,
          styles.bgBlobTopLeft,
          { backgroundColor: activeBlobColor },
        ]}
        pointerEvents="none"
      />
      <View
        style={[styles.bgBlob, styles.bgBlobBottomRight]}
        pointerEvents="none"
      />
      <View style={[styles.bgBlob, styles.bgBlobMidRight]} pointerEvents="none" />

      <View style={styles.tabBarWrapper}>
        <View style={styles.tabBar} accessibilityRole="tablist">
          <Pressable
            onPress={() => handleTabChange('harfler')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'harfler' }}
            style={[
              styles.tabItem,
              activeTab === 'harfler' && styles.tabItemActive,
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'harfler' && styles.tabLabelActive,
              ]}
            >
              Harfler
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleTabChange('heceler')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'heceler' }}
            style={[
              styles.tabItem,
              activeTab === 'heceler' && styles.tabItemActive,
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'heceler' && styles.tabLabelActive,
              ]}
            >
              Heceler
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleTabChange('yazma')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'yazma' }}
            style={[
              styles.tabItem,
              activeTab === 'yazma' && styles.tabItemActive,
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'yazma' && styles.tabLabelActive,
              ]}
            >
              Yazma
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.contentArea}>
        {activeTab === 'harfler' ? (
          <View style={styles.content}>
            <View
              style={styles.dotsRow}
              accessible
              accessibilityLabel={`${currentIndex + 1} / ${LETTERS.length}`}
            >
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
        ) : activeTab === 'heceler' ? (
          <View style={styles.content}>
            <Pressable
              onPress={handleSyllableListenPress}
              accessibilityRole="button"
              accessibilityLabel={`${currentSyllable.text} hecesi, sesi dinlemek için dokunun`}
              style={({ pressed }) => [
                styles.letterCard,
                styles.syllableDisplayCard,
                {
                  borderColor: currentSyllable.borderColor,
                  shadowColor: currentSyllable.color,
                },
                pressed && styles.letterCardPressed,
              ]}
            >
              <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                <Text
                  style={[
                    styles.syllableDisplayText,
                    {
                      color: currentSyllable.color,
                      textShadowColor: currentSyllable.shadowColor,
                    },
                  ]}
                  selectable={false}
                >
                  {currentSyllable.text}
                </Text>
              </Animated.View>
            </Pressable>

            <Pressable
              onPress={handleSyllableListenPress}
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

            <View style={styles.syllableGrid}>
              {SYLLABLES.map((item, idx) => {
                const isSelected = idx === selectedSyllableIndex;
                return (
                  <Pressable
                    key={item.text}
                    onPress={() => handleSyllablePress(idx)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.text} hecesi`}
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.syllableCard,
                      {
                        borderColor: isSelected ? item.color : item.borderColor,
                        backgroundColor: isSelected ? item.bgTint : '#FFFFFF',
                        borderBottomColor: isSelected
                          ? item.color
                          : item.borderColor,
                      },
                      pressed && styles.syllableCardPressed,
                    ]}
                  >
                    <Text
                      style={[styles.syllableCardText, { color: item.color }]}
                      selectable={false}
                    >
                      {item.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <WritingTab />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    alignItems: 'center',
    justifyContent: 'flex-start',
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
  tabBarWrapper: {
    width: '100%',
    maxWidth: 380,
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : Platform.OS === 'android' ? 44 : 28,
    paddingBottom: 8,
    zIndex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    padding: 6,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemActive: {
    backgroundColor: '#2563EB',
  },
  tabLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#475569',
  },
  tabLabelActive: {
    color: '#FFFFFF',
  },
  contentArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 24,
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
  syllableDisplayCard: {
    height: 196,
    paddingHorizontal: 20,
  },
  syllableDisplayText: {
    fontSize: 96,
    lineHeight: 118,
    fontWeight: '900',
    textShadowOffset: { width: 4, height: 4 },
    textShadowRadius: 0,
    includeFontPadding: false,
    textAlign: 'center',
  },
  syllableGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    width: '100%',
  },
  syllableCard: {
    width: '31%',
    paddingVertical: 18,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderBottomWidth: 5,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  syllableCardPressed: {
    transform: [{ translateY: 3 }],
    borderBottomWidth: 2,
  },
  syllableCardText: {
    fontSize: 28,
    fontWeight: '800',
  },
  writingSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
  },
  writingLetterOption: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderBottomWidth: 5,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  writingLetterOptionPressed: {
    transform: [{ translateY: 3 }],
    borderBottomWidth: 2,
  },
  writingLetterOptionText: {
    fontSize: 24,
    fontWeight: '900',
  },
  writingCanvas: {
    width: '100%',
    height: 296,
    borderRadius: 40,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  writingGuideLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  writingGuideLetter: {
    fontSize: 228,
    lineHeight: 256,
    fontWeight: '900',
    color: '#E2E8F0',
    includeFontPadding: false,
  },
  writingActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    width: '100%',
  },
  writingActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderBottomWidth: 5,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  clearButton: {
    backgroundColor: '#EF4444',
    borderBottomColor: '#DC2626',
    shadowColor: '#EF4444',
  },
  completeButton: {
    backgroundColor: '#10B981',
    borderBottomColor: '#059669',
    shadowColor: '#10B981',
  },
  clearButtonPressed: {
    transform: [{ translateY: 3 }],
    borderBottomWidth: 2,
    shadowOpacity: 0.1,
  },
  clearButtonDisabled: {
    opacity: 0.45,
  },
  clearButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  congratsSlot: {
    minHeight: 44,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  congratsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#A7F3D0',
  },
  congratsText: {
    color: '#065F46',
    fontSize: 16,
    fontWeight: '800',
  },
});
