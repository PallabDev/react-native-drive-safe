import AsyncStorage from '@react-native-async-storage/async-storage';
import { DrivingEvent } from '../utils/detection';

export interface DriveSession {
  id: string;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  score: number;
  events: DrivingEvent[];
  scoreHistory: { timestamp: number; score: number }[]; // For historical charts
  distanceKm?: number;
  avgSpeedKmh?: number;
}

const STORAGE_KEY = '@safedrive_sessions';

export const storage = {
  // Save a drive session
  saveSession: async (session: DriveSession): Promise<void> => {
    try {
      const existing = await storage.getSessions();
      existing.unshift(session); // Add to the beginning
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    } catch (e) {
      console.error('Failed to save driving session', e);
    }
  },

  // Retrieve all sessions
  getSessions: async (): Promise<DriveSession[]> => {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Failed to load driving sessions', e);
      return [];
    }
  },

  // Clear all history
  clearSessions: async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear sessions', e);
    }
  },

  // Compute overall stats
  getStats: async () => {
    const sessions = await storage.getSessions();
    if (sessions.length === 0) {
      return {
        totalDrives: 0,
        averageScore: 0,
        bestScore: 0,
        recentDrives: [],
      };
    }

    const totalDrives = sessions.length;
    const sumScore = sessions.reduce((sum, s) => sum + s.score, 0);
    const averageScore = Math.round(sumScore / totalDrives);
    const bestScore = Math.max(...sessions.map(s => s.score));

    return {
      totalDrives,
      averageScore,
      bestScore,
      recentDrives: sessions.slice(0, 5), // last 5 drives
    };
  },
};
