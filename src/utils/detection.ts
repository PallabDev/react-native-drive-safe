export interface SensorData {
  x: number;
  y: number;
  z: number;
}

export interface DeviceMotionData {
  acceleration: SensorData | null;
  rotation: { alpha: number; beta: number; gamma: number } | null;
  rotationRate: { alpha: number; beta: number; gamma: number } | null;
}

export type EventType =
  | 'harsh_braking'
  | 'harsh_acceleration'
  | 'sharp_turn'
  | 'aggressive_steering'
  | 'excessive_movement'
  | 'phone_handling';

export interface DrivingEvent {
  id: string;
  type: EventType;
  timestamp: number;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  penalty: number;
  sensorValue: number; // The peak sensor value recorded
}

// Detection Thresholds (using Gs or rad/s)
// Note: Expo Accelerometer reports in Gs (1G = 9.81 m/s^2)
export const THRESHOLDS = {
  HARSH_BRAKING: -0.32,      // y-axis acceleration in Gs (deceleration)
  HARSH_ACCEL: 0.28,         // y-axis acceleration in Gs
  SHARP_TURN: 0.8,           // z-axis (yaw) rotation rate in rad/s
  AGGRESSIVE_STEERING: 1.2,  // x/y-axis rotation rate variance in rad/s
  EXCESSIVE_MOVEMENT: 1.5,   // magnitude variance in Gs
  PHONE_HANDLING: 1.0,       // rotation rate magnitude in rad/s combined with tilt change
};

export const PENALTIES: Record<EventType, number> = {
  harsh_braking: 5,
  harsh_acceleration: 5,
  sharp_turn: 3,
  aggressive_steering: 4,
  excessive_movement: 3,
  phone_handling: 10,
};

export const EVENT_DETAILS: Record<EventType, { title: string; description: string; severity: 'low' | 'medium' | 'high' }> = {
  harsh_braking: {
    title: 'Harsh Braking',
    description: 'Sudden deceleration detected. Drive defensively and keep a safe distance.',
    severity: 'medium',
  },
  harsh_acceleration: {
    title: 'Harsh Acceleration',
    description: 'Rapid start or acceleration. Press the pedal smoothly to save fuel.',
    severity: 'medium',
  },
  sharp_turn: {
    title: 'Sharp Turn',
    description: 'Cornering too fast. Slow down before entering turns.',
    severity: 'low',
  },
  aggressive_steering: {
    title: 'Aggressive Steering',
    description: 'Rapid steering adjustments. Maintain steady control of the wheel.',
    severity: 'medium',
  },
  excessive_movement: {
    title: 'Excessive Device Movement',
    description: 'Phone is shaking or sliding. Mount it securely on a phone holder.',
    severity: 'low',
  },
  phone_handling: {
    title: 'Phone Handling',
    description: 'Device was picked up or interacted with. Avoid phone usage while driving!',
    severity: 'high',
  },
};

// Low-pass filter to smooth out noise
export function lowPassFilter(current: number, previous: number, alpha = 0.2): number {
  return alpha * current + (1 - alpha) * previous;
}

// Calculate vector magnitude
export function getMagnitude(data: SensorData): number {
  return Math.sqrt(data.x * data.x + data.y * data.y + data.z * data.z);
}

// Check for Driving Events from sensor logs
export function detectEvents(
  accel: SensorData,
  gyro: SensorData,
  motion: DeviceMotionData | null,
  lastEventTimes: Record<EventType, number>,
  cooldownMs = 4000 // 4 seconds cooldown between same events to avoid duplicate alerts
): { detected: DrivingEvent | null } {
  const now = Date.now();

  // 1. Harsh Braking & Acceleration (using y-axis of accelerometer or linear acceleration)
  // When mounted in car, y-axis is typically front-back, z-axis is up-down, x-axis is left-right.
  // Note: We also consider absolute linear acceleration if device motion is available to handle different phone orientations.
  let linearY = accel.y;
  
  if (motion?.acceleration) {
    // Convert m/s^2 back to Gs to match our thresholds
    linearY = motion.acceleration.y / 9.81;
  }

  // Harsh Braking: sudden deceleration (negative Gs on y-axis)
  if (linearY < THRESHOLDS.HARSH_BRAKING && (!lastEventTimes.harsh_braking || now - lastEventTimes.harsh_braking > cooldownMs)) {
    return {
      detected: {
        id: `hb_${now}`,
        type: 'harsh_braking',
        timestamp: now,
        title: EVENT_DETAILS.harsh_braking.title,
        description: EVENT_DETAILS.harsh_braking.description,
        severity: EVENT_DETAILS.harsh_braking.severity,
        penalty: PENALTIES.harsh_braking,
        sensorValue: Number(linearY.toFixed(2)),
      },
    };
  }

  // Harsh Acceleration: sudden acceleration (positive Gs on y-axis)
  if (linearY > THRESHOLDS.HARSH_ACCEL && (!lastEventTimes.harsh_acceleration || now - lastEventTimes.harsh_acceleration > cooldownMs)) {
    return {
      detected: {
        id: `ha_${now}`,
        type: 'harsh_acceleration',
        timestamp: now,
        title: EVENT_DETAILS.harsh_acceleration.title,
        description: EVENT_DETAILS.harsh_acceleration.description,
        severity: EVENT_DETAILS.harsh_acceleration.severity,
        penalty: PENALTIES.harsh_acceleration,
        sensorValue: Number(linearY.toFixed(2)),
      },
    };
  }

  // 2. Sharp Turn (yaw rotation - rotation around z axis or y axis depending on mounting)
  const rotationRateMag = Math.abs(gyro.z); // rate around Z axis
  if (rotationRateMag > THRESHOLDS.SHARP_TURN && (!lastEventTimes.sharp_turn || now - lastEventTimes.sharp_turn > cooldownMs)) {
    return {
      detected: {
        id: `st_${now}`,
        type: 'sharp_turn',
        timestamp: now,
        title: EVENT_DETAILS.sharp_turn.title,
        description: EVENT_DETAILS.sharp_turn.description,
        severity: EVENT_DETAILS.sharp_turn.severity,
        penalty: PENALTIES.sharp_turn,
        sensorValue: Number(rotationRateMag.toFixed(2)),
      },
    };
  }

  // 3. Aggressive Steering (high gyroscope movement on X/Y axes representing sudden lane changes)
  const steeringMag = Math.sqrt(gyro.x * gyro.x + gyro.y * gyro.y);
  if (steeringMag > THRESHOLDS.AGGRESSIVE_STEERING && (!lastEventTimes.aggressive_steering || now - lastEventTimes.aggressive_steering > cooldownMs)) {
    return {
      detected: {
        id: `as_${now}`,
        type: 'aggressive_steering',
        timestamp: now,
        title: EVENT_DETAILS.aggressive_steering.title,
        description: EVENT_DETAILS.aggressive_steering.description,
        severity: EVENT_DETAILS.aggressive_steering.severity,
        penalty: PENALTIES.aggressive_steering,
        sensorValue: Number(steeringMag.toFixed(2)),
      },
    };
  }

  // 4. Phone Handling
  // Typically, if a user picks up the phone while driving, we see high angular velocity (gyro)
  // along with rotation/orientation angle changes.
  const gyroMag = getMagnitude(gyro);
  let isPhoneHandled = false;
  if (gyroMag > THRESHOLDS.PHONE_HANDLING) {
    if (motion?.rotation) {
      // If motion orientation changes significantly or rotationRate is high
      isPhoneHandled = true;
    } else {
      // Fallback: high overall gyroscope activity
      isPhoneHandled = gyroMag > 1.8;
    }
  }

  if (isPhoneHandled && (!lastEventTimes.phone_handling || now - lastEventTimes.phone_handling > cooldownMs * 1.5)) {
    return {
      detected: {
        id: `ph_${now}`,
        type: 'phone_handling',
        timestamp: now,
        title: EVENT_DETAILS.phone_handling.title,
        description: EVENT_DETAILS.phone_handling.description,
        severity: EVENT_DETAILS.phone_handling.severity,
        penalty: PENALTIES.phone_handling,
        sensorValue: Number(gyroMag.toFixed(2)),
      },
    };
  }

  // 5. Excessive Device Movement (phone shaking / sliding around in car)
  // High variance in accelerometer magnitude
  const accelMag = getMagnitude(accel);
  const accelDev = Math.abs(accelMag - 1.0); // Deviation from normal gravity (1G)
  if (accelDev > THRESHOLDS.EXCESSIVE_MOVEMENT && (!lastEventTimes.excessive_movement || now - lastEventTimes.excessive_movement > cooldownMs)) {
    return {
      detected: {
        id: `em_${now}`,
        type: 'excessive_movement',
        timestamp: now,
        title: EVENT_DETAILS.excessive_movement.title,
        description: EVENT_DETAILS.excessive_movement.description,
        severity: EVENT_DETAILS.excessive_movement.severity,
        penalty: PENALTIES.excessive_movement,
        sensorValue: Number(accelDev.toFixed(2)),
      },
    };
  }

  return { detected: null };
}
