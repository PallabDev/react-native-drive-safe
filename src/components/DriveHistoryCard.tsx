import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Calendar, ChevronRight } from 'lucide-react-native';
import { DriveSession } from '../services/storage';
import { getSafetyRating } from '../utils/feedback';

interface DriveHistoryCardProps {
  session: DriveSession;
  onPress: () => void;
}

export const DriveHistoryCard: React.FC<DriveHistoryCardProps> = ({ session, onPress }) => {
  const rating = getSafetyRating(session.score);
  
  // Format Date
  const dateStr = new Date(session.startTime).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  
  const timeStr = new Date(session.startTime).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Format Duration
  const minutes = Math.floor(session.durationSeconds / 60);
  const seconds = session.durationSeconds % 60;
  const durationStr = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.leftColumn}>
        <View style={styles.dateTimeContainer}>
          <Calendar size={14} color="#A0A5B0" style={styles.icon} />
          <Text style={styles.dateText}>{dateStr} • {timeStr}</Text>
        </View>
        <View style={styles.metricsContainer}>
          <Text style={styles.metricText}>Duration: <Text style={styles.boldText}>{durationStr}</Text></Text>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.metricText}>Events: <Text style={styles.boldText}>{session.events.length}</Text></Text>
        </View>
      </View>

      <View style={styles.rightColumn}>
        <View style={styles.scoreContainer}>
          <Text style={styles.scoreNumber}>{session.score}</Text>
          <Text style={[styles.ratingLabel, { color: rating.feedbackColor }]}>{rating.label}</Text>
        </View>
        <ChevronRight size={18} color="#A0A5B0" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E2024',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  leftColumn: {
    flex: 1,
  },
  dateTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  icon: {
    marginRight: 6,
  },
  dateText: {
    color: '#A0A5B0',
    fontSize: 13,
  },
  metricsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricText: {
    color: '#FFFFFF',
    fontSize: 13,
  },
  boldText: {
    fontWeight: '600',
    color: '#FFF0E6',
  },
  dot: {
    color: '#A0A5B0',
    marginHorizontal: 8,
    fontSize: 10,
  },
  rightColumn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
  },
  scoreContainer: {
    alignItems: 'flex-end',
    marginRight: 10,
  },
  scoreNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  ratingLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 2,
    letterSpacing: 0.5,
  },
});
