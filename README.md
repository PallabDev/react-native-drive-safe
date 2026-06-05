# SafeDrive 🚗💨
> SafeDrive is a premium, dark-themed React Native MVP built on Expo 55 that monitors driving behavior using device sensors, generates a real-time safety score out of 100, detects dangerous driving events, and visualizes trip statistics on a premium dashboard.

---

## 🎨 Design & Aesthetic Reference

SafeDrive's styling is directly inspired by modern, premium automotive dashboards:
* **Background:** Sleek ultra-dark gray/black (`#0F1115` & `#1E2024`) to minimize driver glare at night.
* **Accents:** Warm peach/beige (`#FFF0E6`, `#FBC8B2`, `#8A5C4C`) and harmonic green/yellow/red indicators for telemetry alerts.
* **Typography:** Clean, high-contrast sans-serif layout.
* **Dynamic Animations:** Floating, auto-dismissing event alert toasts for real-time driver feedback.

---

## 📱 Tech Stack Used

* **Framework:** React Native with Expo SDK 55.
* **Language:** TypeScript (Strict Type Safety).
* **Sensors Integration:** `expo-sensors`.
* **State Management:** Custom React hooks (`useDrivingSensors.ts`).
* **Icons:** `lucide-react-native` (Consistent, modern styling).
* **Data Visualization:** Custom SVG-based `LineChart` and `CircularProgress` (built using `react-native-svg` for maximum performance and compatibility).
* **Local Storage:** `@react-native-async-storage/async-storage` for trip history persistence.

---

## 📡 Sensors & Event Detection Strategy

SafeDrive continuously samples device telemetry at **10Hz (every 100ms)** to balance event detection precision and device battery longevity.

We combine multiple sensor streams:
1. **Accelerometer:** Monitors linear forces (forward, backward, lateral Gs).
2. **Gyroscope:** Measures rotation rate (angular velocity in radians per second).
3. **DeviceMotion:** Isolates linear acceleration from gravity ($9.81 \text{ m/s}^2$) and tracks absolute device orientation.

### Event Thresholds

| Event Type | Sensor Stream | Trigger Metric | Threshold Value | Score Penalty |
| :--- | :--- | :--- | :--- | :--- |
| **Harsh Braking** | Accelerometer (Linear Y) | Deceleration force | $a < -0.32g$ (approx. $-3.14 \text{ m/s}^2$) | `-5` |
| **Harsh Acceleration** | Accelerometer (Linear Y) | Acceleration force | $a > 0.28g$ (approx. $2.75 \text{ m/s}^2$) | `-5` |
| **Sharp Turn** | Gyroscope (Yaw Z) | Rotational rate | $\omega_z > 0.8 \text{ rad/s}$ | `-3` |
| **Aggressive Steering** | Gyroscope (X/Y magnitude) | Rapid steering change | Magnitude $> 1.2 \text{ rad/s}$ | `-4` |
| **Excessive Device Movement**| Accelerometer (Total) | Orientation-free motion variance | Variance $> 1.5g$ from Earth gravity | `-3` |
| **Phone Handling** | DeviceMotion (Rotation + Gyro) | Pickups and interactive tilts | Angular rate $> 1.0 \text{ rad/s}$ with tilt change | `-10` |

*To prevent multiple duplicate alerts for a single event (e.g. holding the phone for 2 seconds), a **4-second cooldown window** is applied between events of the same type.*

---

## 💯 Driving Score & Safety Rating System

Every driving session begins with a perfect score of **100**. When an event is detected, its penalty is subtracted from the score (minimum score is locked at **0**).

At the end of the trip, a safety rating is calculated:
* **90 – 100:** 🟢 `Excellent` - Anticipative driving and perfect phone dock.
* **75 – 89:** 🟡 `Good` - Normal driving, minor telemetry events.
* **60 – 74:** 🟠 `Fair` - Moderate acceleration/steering issues.
* **0 – 59:** 🔴 `Poor` - High-risk driving behavior, excessive phone handling.

---

## 🛠️ Verification & Simulation Mode
Because testing harsh braking, steering, or phone usage is difficult without a moving vehicle, SafeDrive includes a **Simulation Panel** directly in the Active Drive screen. 

Developers and evaluators can tap simulated buttons (e.g., *Trigger Braking*, *Trigger Phone Handling*) to immediately test the real-time event alert toast, score decrements, live dashboard updating, and summary screen aggregation.

---

## 🚀 How to Run Locally

### 1. Prerequisites
Ensure you have [Node.js](https://nodejs.org/) installed.

### 2. Installation
Navigate to the project directory and install the packages:
```bash
npm install
```

### 3. Run the App
Start the Expo development server:
```bash
npx expo start
```

* To run on an **iOS Device** or **Android Device**, download the **Expo Go** app and scan the QR code displayed in the terminal.
* To run on **iOS Simulator**: press `i` in the terminal (Xcode required).
* To run on **Android Emulator**: press `a` in the terminal (Android Studio required).

---

## 🧠 Assumptions Made
* **Device Placement:** When the drive starts, we assume the phone is relatively stable (either docked in a car mount or laid flat). The event logic calibrates to the baseline orientation.
* **Axes Layout:** In typical portrait vehicle mounting:
  * **Y-axis:** Runs front-to-back (tracks braking and acceleration).
  * **X-axis:** Runs side-to-side (tracks lane changes).
  * **Z-axis:** Runs vertical (tracks yaw and rotation).
