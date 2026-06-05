import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Animated, Platform } from 'react-native';
import { AlertTriangle, AlertCircle, PhoneOff, Compass } from 'lucide-react-native';
import { DrivingEvent } from '../utils/detection';

interface EventToastProps {
  event: DrivingEvent | null;
}

export const EventToast: React.FC<EventToastProps> = ({ event }) => {
  const slideAnim = useRef(new Animated.Value(-120)).current; // Start hidden above screen

  useEffect(() => {
    if (event) {
      // Slide Down
      Animated.spring(slideAnim, {
        toValue: Platform.OS === 'ios' ? 50 : 20,
        useNativeDriver: true,
        tension: 50,
        friction: 8,
      }).start();
    } else {
      // Slide Up Out
      Animated.timing(slideAnim, {
        toValue: -120,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [event]);

  if (!event) return null;

  // Choose icon and color based on severity and type
  let IconComponent = AlertCircle;
  let bgTheme = '#E74C3C'; // Red for high
  
  if (event.type === 'phone_handling') {
    IconComponent = PhoneOff;
    bgTheme = '#E74C3C';
  } else if (event.severity === 'medium') {
    IconComponent = AlertTriangle;
    bgTheme = '#E67E22'; // Orange
  } else if (event.severity === 'low') {
    IconComponent = Compass;
    bgTheme = '#F1C40F'; // Yellow
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={[styles.innerContainer, { borderLeftColor: bgTheme }]}>
        <View style={[styles.iconWrapper, { backgroundColor: `${bgTheme}20` }]}>
          <IconComponent size={24} color={bgTheme} />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>{event.title}</Text>
          <Text style={styles.description}>{event.description}</Text>
        </View>
        <View style={[styles.penaltyBadge, { backgroundColor: bgTheme }]}>
          <Text style={styles.penaltyText}>-{event.penalty}</Text>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    zIndex: 9999,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  innerContainer: {
    backgroundColor: '#1E2024',
    borderRadius: 12,
    borderLeftWidth: 5,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  description: {
    fontSize: 12,
    color: '#A0A5B0',
    lineHeight: 16,
  },
  penaltyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 8,
  },
  penaltyText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
