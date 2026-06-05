import { useState, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Accelerometer, Gyroscope, DeviceMotion } from 'expo-sensors';
import {
  SensorData,
  DeviceMotionData,
  DrivingEvent,
  EventType,
  detectEvents,
  lowPassFilter,
  PENALTIES,
} from '../utils/detection';

const SENSOR_INTERVAL_MS = 100; // 10Hz sampling frequency (ideal for battery & detection)
const SCORE_HISTORY_INTERVAL_MS = 5000; // Log score every 5 seconds for chart

export function useDrivingSensors() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isDriving, setIsDriving] = useState(false);
  const [score, setScore] = useState(100);
  const [duration, setDuration] = useState(0);
  const [events, setEvents] = useState<DrivingEvent[]>([]);
  const [scoreHistory, setScoreHistory] = useState<{ timestamp: number; score: number }[]>([]);
  const [latestEvent, setLatestEvent] = useState<DrivingEvent | null>(null);

  // Live sensor values to show on the dashboard
  const [liveAccel, setLiveAccel] = useState<SensorData>({ x: 0, y: 0, z: 0 });
  const [liveGyro, setLiveGyro] = useState<SensorData>({ x: 0, y: 0, z: 0 });
  const [liveMotion, setLiveMotion] = useState<{ pitch: number; roll: number; yaw: number }>({ pitch: 0, roll: 0, yaw: 0 });

  // Refs for tracking sensor values to use in the real-time loop without re-renders
  const accelRef = useRef<SensorData>({ x: 0, y: 0, z: 0 });
  const gyroRef = useRef<SensorData>({ x: 0, y: 0, z: 0 });
  const motionRef = useRef<DeviceMotionData | null>(null);
  const lastEventTimesRef = useRef<Record<EventType, number>>({
    harsh_braking: 0,
    harsh_acceleration: 0,
    sharp_turn: 0,
    aggressive_steering: 0,
    excessive_movement: 0,
    phone_handling: 0,
  });

  // Timer refs
  const durationIntervalRef = useRef<any>(null);
  const scoreHistoryIntervalRef = useRef<any>(null);
  const sensorProcessingIntervalRef = useRef<any>(null);

  // Subscriptions refs
  const accelSubRef = useRef<any>(null);
  const gyroSubRef = useRef<any>(null);
  const motionSubRef = useRef<any>(null);

  // Check and Request permissions
  const checkPermissions = async () => {
    try {
      if (Platform.OS === 'web') {
        setHasPermission(true);
        return true;
      }

      // Check if DeviceMotion is available (false on most simulators)
      const isMotionAvailable = await DeviceMotion.isAvailableAsync();
      
      if (!isMotionAvailable) {
        console.log('Device motion sensors not available (likely simulator/emulator). Bypassing checks.');
        setHasPermission(true);
        return true;
      }

      // Check device motion permissions (required on iOS 13+)
      const motionStatus = await DeviceMotion.requestPermissionsAsync();
      let granted = motionStatus.granted;

      // Fallback for Android device/simulator environments
      if (!granted && Platform.OS === 'android') {
        const isAccelAvailable = await Accelerometer.isAvailableAsync();
        if (isAccelAvailable) {
          granted = true;
        }
      }

      setHasPermission(granted);
      return granted;
    } catch (error) {
      console.warn('Failed to request sensor permissions:', error);
      // Fallback: If it throws an error (e.g. mock environments), check if standard accelerometer is available
      try {
        const isAccelAvailable = await Accelerometer.isAvailableAsync();
        if (isAccelAvailable) {
          setHasPermission(true);
          return true;
        }
      } catch (e) {
        // Ignore fallback errors
      }
      setHasPermission(false);
      return false;
    }
  };

  useEffect(() => {
    checkPermissions();
    return () => {
      stopDrive();
    };
  }, []);

  // Start driving session
  const startDrive = async () => {
    const permissionsGranted = await checkPermissions();
    if (!permissionsGranted) {
      alert('Sensor permissions are required to start a drive session.');
      return;
    }

    // Reset state
    setScore(100);
    setDuration(0);
    setEvents([]);
    const startTime = Date.now();
    setScoreHistory([{ timestamp: startTime, score: 100 }]);
    setLatestEvent(null);
    setIsDriving(true);

    // Set sensor update rates
    Accelerometer.setUpdateInterval(SENSOR_INTERVAL_MS);
    Gyroscope.setUpdateInterval(SENSOR_INTERVAL_MS);
    DeviceMotion.setUpdateInterval(SENSOR_INTERVAL_MS);

    // Initialize previous data for smoothing
    accelRef.current = { x: 0, y: 0, z: 0 };
    gyroRef.current = { x: 0, y: 0, z: 0 };
    motionRef.current = null;
    lastEventTimesRef.current = {
      harsh_braking: 0,
      harsh_acceleration: 0,
      sharp_turn: 0,
      aggressive_steering: 0,
      excessive_movement: 0,
      phone_handling: 0,
    };

    // Subscriptions
    accelSubRef.current = Accelerometer.addListener(data => {
      // Smooth out raw readings with low pass filter
      const prev = accelRef.current;
      accelRef.current = {
        x: lowPassFilter(data.x, prev.x),
        y: lowPassFilter(data.y, prev.y),
        z: lowPassFilter(data.z, prev.z),
      };
      setLiveAccel({ ...accelRef.current });
    });

    gyroSubRef.current = Gyroscope.addListener(data => {
      const prev = gyroRef.current;
      gyroRef.current = {
        x: lowPassFilter(data.x, prev.x),
        y: lowPassFilter(data.y, prev.y),
        z: lowPassFilter(data.z, prev.z),
      };
      setLiveGyro({ ...gyroRef.current });
    });

    motionSubRef.current = DeviceMotion.addListener(data => {
      motionRef.current = {
        acceleration: data.acceleration ? { x: data.acceleration.x, y: data.acceleration.y, z: data.acceleration.z } : null,
        rotation: data.rotation ? { alpha: data.rotation.alpha, beta: data.rotation.beta, gamma: data.rotation.gamma } : null,
        rotationRate: data.rotationRate ? { alpha: data.rotationRate.alpha, beta: data.rotationRate.beta, gamma: data.rotationRate.gamma } : null,
      };

      if (data.rotation) {
        // Convert radians to degrees for displaying on dashboard
        setLiveMotion({
          pitch: Math.round(data.rotation.beta * (180 / Math.PI)),
          roll: Math.round(data.rotation.gamma * (180 / Math.PI)),
          yaw: Math.round(data.rotation.alpha * (180 / Math.PI)),
        });
      }
    });

    // Duration Timer (1 second intervals)
    durationIntervalRef.current = setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);

    // Score History logger (5 second intervals)
    scoreHistoryIntervalRef.current = setInterval(() => {
      setScore(currentScore => {
        setScoreHistory(history => [
          ...history,
          { timestamp: Date.now(), score: currentScore },
        ]);
        return currentScore;
      });
    }, SCORE_HISTORY_INTERVAL_MS);

    // Real-time Event Detection processing loop (runs every 150ms)
    sensorProcessingIntervalRef.current = setInterval(() => {
      const { detected } = detectEvents(
        accelRef.current,
        gyroRef.current,
        motionRef.current,
        lastEventTimesRef.current
      );

      if (detected) {
        triggerEvent(detected);
      }
    }, 150);
  };

  // Helper to handle adding an event (real or simulated)
  const triggerEvent = (event: DrivingEvent) => {
    lastEventTimesRef.current[event.type] = event.timestamp;
    setEvents(prev => [event, ...prev]);
    setLatestEvent(event);

    setScore(prev => {
      const newScore = Math.max(0, prev - event.penalty);
      return newScore;
    });

    // Reset latest event toast after 3.5s
    setTimeout(() => {
      setLatestEvent(curr => (curr?.id === event.id ? null : curr));
    }, 3500);
  };

  // Stop driving session and clean up subscriptions/timers
  const stopDrive = () => {
    setIsDriving(false);

    // Clean up timers
    if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
    if (scoreHistoryIntervalRef.current) clearInterval(scoreHistoryIntervalRef.current);
    if (sensorProcessingIntervalRef.current) clearInterval(sensorProcessingIntervalRef.current);

    durationIntervalRef.current = null;
    scoreHistoryIntervalRef.current = null;
    sensorProcessingIntervalRef.current = null;

    // Unsubscribe from sensors
    if (accelSubRef.current) accelSubRef.current.remove();
    if (gyroSubRef.current) gyroSubRef.current.remove();
    if (motionSubRef.current) motionSubRef.current.remove();

    accelSubRef.current = null;
    gyroSubRef.current = null;
    motionSubRef.current = null;
  };

  // Simulation Mode triggers
  const simulateEvent = (type: EventType) => {
    if (!isDriving) return;

    const now = Date.now();
    const eventTitles: Record<EventType, string> = {
      harsh_braking: 'Harsh Braking (Simulated)',
      harsh_acceleration: 'Harsh Acceleration (Simulated)',
      sharp_turn: 'Sharp Turn (Simulated)',
      aggressive_steering: 'Aggressive Steering (Simulated)',
      excessive_movement: 'Excessive Device Movement (Simulated)',
      phone_handling: 'Phone Handling (Simulated)',
    };

    const eventDetails: Record<EventType, { title: string; desc: string; severity: 'low' | 'medium' | 'high'; val: number }> = {
      harsh_braking: { title: eventTitles.harsh_braking, desc: 'Simulated hard deceleration of -0.42g.', severity: 'medium', val: -0.42 },
      harsh_acceleration: { title: eventTitles.harsh_acceleration, desc: 'Simulated fast acceleration of 0.35g.', severity: 'medium', val: 0.35 },
      sharp_turn: { title: eventTitles.sharp_turn, desc: 'Simulated sharp cornering at 1.15 rad/s.', severity: 'low', val: 1.15 },
      aggressive_steering: { title: eventTitles.aggressive_steering, desc: 'Simulated swift steering oscillation of 1.48 rad/s.', severity: 'medium', val: 1.48 },
      excessive_movement: { title: eventTitles.excessive_movement, desc: 'Simulated device sliding vibration variance of 1.95g.', severity: 'low', val: 1.95 },
      phone_handling: { title: eventTitles.phone_handling, desc: 'Simulated phone pickup/interaction detected.', severity: 'high', val: 2.10 },
    };

    const detail = eventDetails[type];

    const simulatedEvent: DrivingEvent = {
      id: `sim_${type}_${now}`,
      type,
      timestamp: now,
      title: detail.title,
      description: detail.desc,
      severity: detail.severity,
      penalty: PENALTIES[type],
      sensorValue: detail.val,
    };

    triggerEvent(simulatedEvent);
  };

  return {
    hasPermission,
    checkPermissions,
    isDriving,
    score,
    duration,
    events,
    scoreHistory,
    latestEvent,
    liveAccel,
    liveGyro,
    liveMotion,
    startDrive,
    stopDrive,
    simulateEvent,
  };
}
