import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import {
  Shield,
  Activity,
  Maximize2,
  Compass,
  Play,
  History,
  Home,
  ChevronLeft,
  Trash2,
  BrainCircuit,
  Compass as CompassIcon,
  PhoneOff,
  AlertTriangle,
  RotateCcw,
  AlertCircle,
} from 'lucide-react-native';

// Services, Hooks, and Utils
import { storage, DriveSession } from './src/services/storage';
import { useDrivingSensors } from './src/hooks/useDrivingSensors';
import { getAIFeedback, getSafetyRating } from './src/utils/feedback';
import { EVENT_DETAILS, EventType, DrivingEvent } from './src/utils/detection';

// Components
import { CircularProgress } from './src/components/CircularProgress';
import { LineChart } from './src/components/LineChart';
import { EventToast } from './src/components/EventToast';
import { DriveHistoryCard } from './src/components/DriveHistoryCard';

type Screen = 'splash' | 'permissions' | 'home' | 'active_drive' | 'summary' | 'history' | 'details';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('splash');
  const [stats, setStats] = useState({ totalDrives: 0, averageScore: 0, bestScore: 0, recentDrives: [] as DriveSession[] });
  const [historyFilter, setHistoryFilter] = useState<'all' | 'best' | 'latest' | 'worst'>('all');
  const [selectedSession, setSelectedSession] = useState<DriveSession | null>(null);
  const [showConfirmEnd, setShowConfirmEnd] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  // Active drive sensor hook
  const telemetry = useDrivingSensors();

  // Temporary container for the completed drive summary before saving
  const [completedSession, setCompletedSession] = useState<DriveSession | null>(null);

  // Load statistics on startup
  const loadDashboardStats = async () => {
    const s = await storage.getStats();
    setStats(s);
  };

  useEffect(() => {
    // Splash screen animation timer
    const init = async () => {
      await loadDashboardStats();
      setTimeout(() => {
        if (telemetry.hasPermission) {
          setCurrentScreen('home');
        } else {
          setCurrentScreen('permissions');
        }
      }, 2000);
    };
    init();
  }, [telemetry.hasPermission]);

  // Request Permissions callback
  const handleRequestPermission = async () => {
    const granted = await telemetry.checkPermissions();
    if (granted) {
      setCurrentScreen('home');
    } else {
      alert('Sensor permissions are required to use SafeDrive.');
    }
  };

  // Start driving session
  const handleStartDrive = async () => {
    await telemetry.startDrive();
    setCurrentScreen('active_drive');
  };

  // End driving session
  const handleEndDrive = () => {
    telemetry.stopDrive();
    setShowConfirmEnd(false);

    // Create session summary object
    const endTime = Date.now();
    const durationSeconds = telemetry.duration;
    
    // Ensure we have at least start and end score points in the history
    const finalScoreHistory = [...telemetry.scoreHistory];
    if (finalScoreHistory.length === 0 || finalScoreHistory[finalScoreHistory.length - 1].score !== telemetry.score) {
      finalScoreHistory.push({ timestamp: endTime, score: telemetry.score });
    }

    const session: DriveSession = {
      id: `drive_${Date.now()}`,
      startTime: endTime - (durationSeconds * 1000),
      endTime,
      durationSeconds,
      score: telemetry.score,
      events: telemetry.events,
      scoreHistory: finalScoreHistory,
    };

    setCompletedSession(session);
    setCurrentScreen('summary');
  };

  // Save session to storage
  const handleSaveSession = async () => {
    if (completedSession) {
      await storage.saveSession(completedSession);
      await loadDashboardStats();
      setCompletedSession(null);
      setCurrentScreen('home');
    }
  };

  // Discard driving session
  const handleDiscardSession = () => {
    setCompletedSession(null);
    setCurrentScreen('home');
  };

  // Clear all history
  const handleClearHistory = async () => {
    await storage.clearSessions();
    await loadDashboardStats();
    setShowConfirmClear(false);
    setCurrentScreen('home');
  };

  // Get filtered history sessions
  const getFilteredSessions = (sessions: DriveSession[]) => {
    const filtered = [...sessions];
    if (historyFilter === 'best') {
      return filtered.sort((a, b) => b.score - a.score);
    }
    if (historyFilter === 'worst') {
      return filtered.sort((a, b) => a.score - b.score);
    }
    if (historyFilter === 'latest') {
      return filtered.sort((a, b) => b.startTime - a.startTime);
    }
    return filtered; // 'all' (default sorted by latest)
  };

  // Render Splash Screen
  const renderSplash = () => (
    <View style={styles.splashContainer}>
      <View style={styles.splashLogoContainer}>
        <View style={styles.shieldWrapper}>
          <Shield size={72} color="#FBC8B2" strokeWidth={1.5} />
        </View>
        <Text style={styles.splashTitle}>SafeDrive</Text>
        <Text style={styles.splashSubtitle}>Drive safe. Stay safe.</Text>
      </View>
      <View style={styles.splashLoaderContainer}>
        <ActivityIndicator size="small" color="#FBC8B2" />
        <Text style={styles.splashLoaderText}>Initializing sensors...</Text>
      </View>
    </View>
  );

  // Render Permissions Screen
  const renderPermissions = () => (
    <View style={styles.permissionsContainer}>
      <View style={styles.permissionCard}>
        <View style={styles.shieldWrapperLarge}>
          <Shield size={80} color="#FBC8B2" />
        </View>
        <Text style={styles.permissionHeading}>We need access to your sensors</Text>
        <Text style={styles.permissionDescription}>
          SafeDrive uses your device sensors to detect driving behavior, log acceleration spikes, and calculate safety scores.
        </Text>

        <View style={styles.permissionList}>
          <View style={styles.permissionItem}>
            <Activity size={20} color="#FBC8B2" style={styles.permissionIcon} />
            <View>
              <Text style={styles.permissionItemTitle}>Accelerometer</Text>
              <Text style={styles.permissionItemDesc}>Detect sudden changes & harsh braking</Text>
            </View>
          </View>
          <View style={styles.permissionItem}>
            <Maximize2 size={20} color="#FBC8B2" style={styles.permissionIcon} />
            <View>
              <Text style={styles.permissionItemTitle}>Motion Sensors</Text>
              <Text style={styles.permissionItemDesc}>Detect vehicle turns and phone vibration</Text>
            </View>
          </View>
          <View style={styles.permissionItem}>
            <Compass size={20} color="#FBC8B2" style={styles.permissionIcon} />
            <View>
              <Text style={styles.permissionItemTitle}>Gyroscope</Text>
              <Text style={styles.permissionItemDesc}>Detect orientation & steering movements</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.buttonPrimary} onPress={handleRequestPermission}>
          <Text style={styles.buttonPrimaryText}>Grant Permission</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.buttonSecondary} onPress={() => setCurrentScreen('home')}>
          <Text style={styles.buttonSecondaryText}>Not Now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Render Home Dashboard Screen
  const renderHome = () => {
    const avgRating = getSafetyRating(stats.averageScore);
    const lastSession: DriveSession | undefined = stats.recentDrives[0];
    const lastSessionRating = lastSession ? getSafetyRating(lastSession.score) : null;

    return (
      <ScrollView style={styles.screenScroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerWelcome}>Hello, Driver 👋</Text>
            <Text style={styles.headerSubtitle}>Drive safe and keep improving!</Text>
          </View>
        </View>

        {/* Dashboard Grid Score Summary */}
        <View style={styles.scoreSummaryCard}>
          <View style={styles.scoreSummaryLeft}>
            <Text style={styles.summaryLabel}>Average Score</Text>
            <Text style={styles.summaryScoreNumber}>{stats.totalDrives > 0 ? stats.averageScore : '--'}</Text>
            {stats.totalDrives > 0 && (
              <View style={[styles.ratingBadge, { backgroundColor: `${avgRating.feedbackColor}20` }]}>
                <Text style={[styles.ratingBadgeText, { color: avgRating.feedbackColor }]}>{avgRating.label}</Text>
              </View>
            )}
          </View>
          <View style={styles.dividerVertical} />
          <View style={styles.scoreSummaryRight}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Drives</Text>
              <Text style={styles.statValue}>{stats.totalDrives}</Text>
            </View>
            <View style={[styles.statBox, { marginTop: 12 }]}>
              <Text style={styles.statLabel}>Best Score</Text>
              <Text style={styles.statValue}>{stats.totalDrives > 0 ? stats.bestScore : '--'}</Text>
            </View>
          </View>
        </View>

        {/* Last Drive Card */}
        {lastSession && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Last Drive</Text>
            <TouchableOpacity 
              style={styles.lastDriveCard}
              onPress={() => {
                setSelectedSession(lastSession);
                setCurrentScreen('details');
              }}
            >
              <View style={styles.lastDriveLeft}>
                <Text style={styles.lastDriveDate}>
                  {new Date(lastSession.startTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </Text>
                <Text style={styles.lastDriveTime}>
                  {new Date(lastSession.startTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <View style={styles.lastDriveRight}>
                <Text style={styles.lastDriveScore}>{lastSession.score}</Text>
                <Text style={[styles.lastDriveRating, { color: lastSessionRating?.feedbackColor }]}>
                  {lastSessionRating?.label}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Recent Drives list */}
        <View style={[styles.sectionContainer, { flex: 1 }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recent Drives</Text>
            {stats.totalDrives > 0 && (
              <TouchableOpacity onPress={() => setCurrentScreen('history')}>
                <Text style={styles.viewAllText}>View History</Text>
              </TouchableOpacity>
            )}
          </View>

          {stats.recentDrives.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <History size={40} color="#A0A5B0" strokeWidth={1.5} />
              <Text style={styles.emptyStateTitle}>No drives yet</Text>
              <Text style={styles.emptyStateDesc}>Start your first drive and see your history here.</Text>
            </View>
          ) : (
            stats.recentDrives.map((session: DriveSession) => (
              <DriveHistoryCard
                key={session.id}
                session={session}
                onPress={() => {
                  setSelectedSession(session);
                  setCurrentScreen('details');
                }}
              />
            ))
          )}
        </View>

        {/* Action Button */}
        <TouchableOpacity style={[styles.buttonPrimary, styles.startDriveButton]} onPress={handleStartDrive}>
          <Play size={20} color="#0F1115" fill="#0F1115" style={{ marginRight: 8 }} />
          <Text style={styles.buttonPrimaryText}>Start Drive</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  // Render Active Drive Screen
  const renderActiveDrive = () => {
    const rating = getSafetyRating(telemetry.score);

    // Format Duration
    const minutes = Math.floor(telemetry.duration / 60);
    const seconds = telemetry.duration % 60;
    const durationStr = `${minutes < 10 ? '0' : ''}${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

    return (
      <View style={styles.activeDriveContainer}>
        {/* Toast Alert overlay */}
        <EventToast event={telemetry.latestEvent} />

        <ScrollView style={styles.screenScroll} contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.activeHeader}>
            <View style={styles.pulseContainer}>
              <View style={styles.pulseIndicator} />
              <Text style={styles.activeDrivingText}>Driving Session Active</Text>
            </View>
            <Text style={styles.activeTimerText}>{durationStr}</Text>
          </View>

          {/* Current Score Progress */}
          <View style={styles.activeScoreContainer}>
            <CircularProgress score={telemetry.score} ratingLabel={rating.label} />
          </View>

          {/* Live Sensor Metrics Display */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Live Sensors</Text>
            <View style={styles.sensorsGrid}>
              <View style={styles.sensorItemCard}>
                <Text style={styles.sensorCardTitle}>Accelerometer (G)</Text>
                <View style={styles.sensorValueRow}>
                  <Text style={styles.sensorValueText}>x: {telemetry.liveAccel.x.toFixed(2)}</Text>
                  <Text style={styles.sensorValueText}>y: {telemetry.liveAccel.y.toFixed(2)}</Text>
                  <Text style={styles.sensorValueText}>z: {telemetry.liveAccel.z.toFixed(2)}</Text>
                </View>
              </View>

              <View style={[styles.sensorItemCard, { marginTop: 10 }]}>
                <Text style={styles.sensorCardTitle}>Gyroscope (rad/s)</Text>
                <View style={styles.sensorValueRow}>
                  <Text style={styles.sensorValueText}>x: {telemetry.liveGyro.x.toFixed(2)}</Text>
                  <Text style={styles.sensorValueText}>y: {telemetry.liveGyro.y.toFixed(2)}</Text>
                  <Text style={styles.sensorValueText}>z: {telemetry.liveGyro.z.toFixed(2)}</Text>
                </View>
              </View>

              <View style={[styles.sensorItemCard, { marginTop: 10 }]}>
                <Text style={styles.sensorCardTitle}>Device Motion (Orientation)</Text>
                <View style={styles.sensorValueRow}>
                  <Text style={styles.sensorValueText}>Pitch: {telemetry.liveMotion.pitch}°</Text>
                  <Text style={styles.sensorValueText}>Roll: {telemetry.liveMotion.roll}°</Text>
                  <Text style={styles.sensorValueText}>Yaw: {telemetry.liveMotion.yaw}°</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Event Simulator Panel */}
          <View style={styles.sectionContainer}>
            <View style={styles.simulatorHeader}>
              <BrainCircuit size={18} color="#FBC8B2" style={{ marginRight: 6 }} />
              <Text style={styles.simulatorTitle}>Event Simulation Console</Text>
            </View>
            <Text style={styles.simulatorSubtitle}>
              Simulate sensor spikes to test score penalties, local alerts, and driving logic instantly without a car.
            </Text>

            <View style={styles.simulatorGrid}>
              <TouchableOpacity
                style={styles.simulatorButton}
                onPress={() => telemetry.simulateEvent('harsh_braking')}
              >
                <AlertCircle size={16} color="#E74C3C" style={{ marginBottom: 4 }} />
                <Text style={styles.simulatorButtonText}>Harsh Brake</Text>
                <Text style={styles.simulatorPenaltyText}>-5 pts</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.simulatorButton}
                onPress={() => telemetry.simulateEvent('harsh_acceleration')}
              >
                <AlertTriangle size={16} color="#E67E22" style={{ marginBottom: 4 }} />
                <Text style={styles.simulatorButtonText}>Harsh Accel</Text>
                <Text style={styles.simulatorPenaltyText}>-5 pts</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.simulatorButton}
                onPress={() => telemetry.simulateEvent('sharp_turn')}
              >
                <CompassIcon size={16} color="#F1C40F" style={{ marginBottom: 4 }} />
                <Text style={styles.simulatorButtonText}>Sharp Turn</Text>
                <Text style={styles.simulatorPenaltyText}>-3 pts</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.simulatorButton}
                onPress={() => telemetry.simulateEvent('aggressive_steering')}
              >
                <CompassIcon size={16} color="#F1C40F" style={{ marginBottom: 4 }} />
                <Text style={styles.simulatorButtonText}>Steering Osc.</Text>
                <Text style={styles.simulatorPenaltyText}>-4 pts</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.simulatorButton}
                onPress={() => telemetry.simulateEvent('excessive_movement')}
              >
                <Activity size={16} color="#A0A5B0" style={{ marginBottom: 4 }} />
                <Text style={styles.simulatorButtonText}>Vibration</Text>
                <Text style={styles.simulatorPenaltyText}>-3 pts</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.simulatorButton}
                onPress={() => telemetry.simulateEvent('phone_handling')}
              >
                <PhoneOff size={16} color="#E74C3C" style={{ marginBottom: 4 }} />
                <Text style={styles.simulatorButtonText}>Phone Handling</Text>
                <Text style={styles.simulatorPenaltyText}>-10 pts</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Recent Events List */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Detected Events ({telemetry.events.length})</Text>
            {telemetry.events.length === 0 ? (
              <View style={styles.emptyStateCard}>
                <Text style={styles.emptyStateTitle}>Safe Driving!</Text>
                <Text style={styles.emptyStateDesc}>No telemetry alerts recorded during this drive.</Text>
              </View>
            ) : (
              telemetry.events.map((event: DrivingEvent) => {
                const isSimulated = event.id.startsWith('sim_');
                return (
                  <View key={event.id} style={styles.activeEventCard}>
                    <View style={styles.eventCardHeader}>
                      <Text style={styles.eventCardTitle}>{event.title}</Text>
                      <Text style={styles.eventCardPenalty}>-{event.penalty}</Text>
                    </View>
                    <Text style={styles.eventCardDesc}>{event.description}</Text>
                    <View style={styles.eventCardFooter}>
                      <Text style={styles.eventCardTime}>
                        {new Date(event.timestamp).toLocaleTimeString(undefined, {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </Text>
                      {isSimulated && (
                        <View style={styles.simulatedBadge}>
                          <Text style={styles.simulatedBadgeText}>SIMULATED</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>

        {/* Footer Actions */}
        <View style={styles.activeFooterActions}>
          <TouchableOpacity style={styles.buttonDanger} onPress={() => setShowConfirmEnd(true)}>
            <Text style={styles.buttonPrimaryText}>End Drive</Text>
          </TouchableOpacity>
        </View>

        {/* Confirmation Modal */}
        <Modal visible={showConfirmEnd} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>End Session?</Text>
              <Text style={styles.modalDescription}>
                Are you sure you want to end this driving session? Your stats will be processed.
              </Text>
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalButtonSecondary} onPress={() => setShowConfirmEnd(false)}>
                  <Text style={styles.modalButtonSecondaryText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalButtonPrimary} onPress={handleEndDrive}>
                  <Text style={styles.modalButtonPrimaryText}>End Drive</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  };

  // Render Drive Summary Screen
  const renderSummary = () => {
    if (!completedSession) return null;

    const rating = getSafetyRating(completedSession.score);
    const feedback = getAIFeedback(completedSession.score, completedSession.events);

    // Event Breakdown stats
    const counts = {
      harsh_braking: 0,
      harsh_acceleration: 0,
      sharp_turn: 0,
      aggressive_steering: 0,
      excessive_movement: 0,
      phone_handling: 0,
    };
    completedSession.events.forEach(e => {
      if (counts[e.type] !== undefined) counts[e.type]++;
    });

    const minutes = Math.floor(completedSession.durationSeconds / 60);
    const seconds = completedSession.durationSeconds % 60;
    const durationStr = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

    return (
      <ScrollView style={styles.screenScroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 }]}>
        <View style={styles.summaryTitleContainer}>
          <Text style={styles.summaryHeading}>Drive Complete!</Text>
          <Text style={styles.summarySubheading}>Let's see how you did</Text>
        </View>

        {/* Score & Rating circle */}
        <View style={styles.summaryCircularContainer}>
          <CircularProgress score={completedSession.score} ratingLabel={rating.label} />
        </View>

        {/* Session Stats grid */}
        <View style={styles.statsSummaryGrid}>
          <View style={styles.summaryStatItem}>
            <Text style={styles.summaryStatLabel}>Duration</Text>
            <Text style={styles.summaryStatValue}>{durationStr}</Text>
          </View>
          <View style={styles.dividerVertical} />
          <View style={styles.summaryStatItem}>
            <Text style={styles.summaryStatLabel}>Total Events</Text>
            <Text style={styles.summaryStatValue}>{completedSession.events.length}</Text>
          </View>
        </View>

        {/* AI Driving Feedback block */}
        <View style={styles.sectionContainer}>
          <View style={styles.feedbackHeader}>
            <BrainCircuit size={18} color="#FBC8B2" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>AI Feedback</Text>
          </View>
          <View style={styles.feedbackBodyCard}>
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        </View>

        {/* Event Breakdown */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Event Breakdown</Text>
          <View style={styles.breakdownList}>
            {(Object.keys(counts) as EventType[]).map(key => {
              const detail = EVENT_DETAILS[key];
              const count = counts[key];
              return (
                <View key={key} style={styles.breakdownItem}>
                  <View style={styles.breakdownItemLeft}>
                    <View style={[styles.bulletPoint, { backgroundColor: count > 0 ? '#E74C3C' : '#2A2D35' }]} />
                    <Text style={styles.breakdownItemName}>{detail?.title || key}</Text>
                  </View>
                  <Text style={styles.breakdownItemCount}>{count}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Score Over Time Chart */}
        {completedSession.scoreHistory.length > 1 && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Score Timeline</Text>
            <View style={styles.chartContainerCard}>
              <LineChart data={completedSession.scoreHistory} />
            </View>
          </View>
        )}

        {/* Footer Actions */}
        <View style={styles.summaryFooterActions}>
          <TouchableOpacity style={styles.buttonPrimary} onPress={handleSaveSession}>
            <Text style={styles.buttonPrimaryText}>Save Session</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.buttonSecondary} onPress={handleDiscardSession}>
            <Text style={styles.buttonSecondaryText}>Discard Drive</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  };

  // Render Drive History Screen
  const renderHistory = () => {
    const filtered = getFilteredSessions(stats.recentDrives);

    return (
      <View style={styles.historyContainer}>
        {/* Header */}
        <View style={styles.navigationHeader}>
          <TouchableOpacity onPress={() => setCurrentScreen('home')} style={styles.backButton}>
            <ChevronLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.navHeaderTitle}>Drive History</Text>
          <TouchableOpacity onPress={() => setShowConfirmClear(true)} style={styles.clearAllButton}>
            <Trash2 size={20} color="#E74C3C" />
          </TouchableOpacity>
        </View>

        {/* Filter Sub-Tabs */}
        <View style={styles.filterBar}>
          {(['all', 'best', 'latest', 'worst'] as const).map(f => (
            <TouchableOpacity
              key={f}
              style={[styles.filterTab, historyFilter === f && styles.filterTabActive]}
              onPress={() => setHistoryFilter(f)}
            >
              <Text style={[styles.filterTabText, historyFilter === f && styles.filterTabTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Sessions list */}
        <ScrollView style={styles.screenScroll} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {filtered.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <History size={40} color="#A0A5B0" strokeWidth={1.5} />
              <Text style={styles.emptyStateTitle}>No drives found</Text>
              <Text style={styles.emptyStateDesc}>Try changing your filter or log some drive sessions.</Text>
            </View>
          ) : (
            filtered.map((session: DriveSession) => (
              <DriveHistoryCard
                key={session.id}
                session={session}
                onPress={() => {
                  setSelectedSession(session);
                  setCurrentScreen('details');
                }}
              />
            ))
          )}
        </ScrollView>

        {/* Clear History Modal */}
        <Modal visible={showConfirmClear} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Clear History?</Text>
              <Text style={styles.modalDescription}>
                Are you sure you want to delete all saved driving sessions? This action cannot be undone.
              </Text>
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalButtonSecondary} onPress={() => setShowConfirmClear(false)}>
                  <Text style={styles.modalButtonSecondaryText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalButtonPrimaryDanger} onPress={handleClearHistory}>
                  <Text style={styles.modalButtonPrimaryText}>Clear All</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  };

  // Render Drive Details Screen
  const renderDetails = () => {
    if (!selectedSession) return null;

    const rating = getSafetyRating(selectedSession.score);
    const feedback = getAIFeedback(selectedSession.score, selectedSession.events);

    const minutes = Math.floor(selectedSession.durationSeconds / 60);
    const seconds = selectedSession.durationSeconds % 60;
    const durationStr = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

    const dateStr = new Date(selectedSession.startTime).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const timeStr = new Date(selectedSession.startTime).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <View style={styles.detailsContainer}>
        {/* Navigation Header */}
        <View style={styles.navigationHeader}>
          <TouchableOpacity onPress={() => setCurrentScreen('home')} style={styles.backButton}>
            <ChevronLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.navHeaderTitle}>Drive Details</Text>
          <View style={{ width: 24 }} /> {/* Spacer */}
        </View>

        <ScrollView style={styles.screenScroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 }]}>
          {/* DateTime Banner */}
          <View style={styles.detailsHeaderBanner}>
            <Text style={styles.detailsDateText}>{dateStr}</Text>
            <Text style={styles.detailsTimeText}>{timeStr}</Text>
          </View>

          {/* Score Circle Card */}
          <View style={styles.summaryCircularContainer}>
            <CircularProgress score={selectedSession.score} ratingLabel={rating.label} />
          </View>

          {/* Stats Summary Grid */}
          <View style={styles.statsSummaryGrid}>
            <View style={styles.summaryStatItem}>
              <Text style={styles.summaryStatLabel}>Duration</Text>
              <Text style={styles.summaryStatValue}>{durationStr}</Text>
            </View>
            <View style={styles.dividerVertical} />
            <View style={styles.summaryStatItem}>
              <Text style={styles.summaryStatLabel}>Total Events</Text>
              <Text style={styles.summaryStatValue}>{selectedSession.events.length}</Text>
            </View>
          </View>

          {/* AI Driving Feedback block */}
          <View style={styles.sectionContainer}>
            <View style={styles.feedbackHeader}>
              <BrainCircuit size={18} color="#FBC8B2" style={{ marginRight: 6 }} />
              <Text style={styles.sectionTitle}>AI Feedback</Text>
            </View>
            <View style={styles.feedbackBodyCard}>
              <Text style={styles.feedbackText}>{feedback}</Text>
            </View>
          </View>

          {/* Score Timeline Chart */}
          {selectedSession.scoreHistory.length > 1 && (
            <View style={styles.sectionContainer}>
              <Text style={styles.sectionTitle}>Score Over Time</Text>
              <View style={styles.chartContainerCard}>
                <LineChart data={selectedSession.scoreHistory} />
              </View>
            </View>
          )}

          {/* Events list */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Events Timeline</Text>
            {selectedSession.events.length === 0 ? (
              <View style={styles.emptyStateCard}>
                <Text style={styles.emptyStateTitle}>Safe Driving!</Text>
                <Text style={styles.emptyStateDesc}>No events were recorded during this session.</Text>
              </View>
            ) : (
              selectedSession.events.map((event: DrivingEvent) => {
                const isSimulated = event.id.startsWith('sim_');
                return (
                  <View key={event.id} style={styles.activeEventCard}>
                    <View style={styles.eventCardHeader}>
                      <Text style={styles.eventCardTitle}>{event.title}</Text>
                      <Text style={styles.eventCardPenalty}>-{event.penalty}</Text>
                    </View>
                    <Text style={styles.eventCardDesc}>{event.description}</Text>
                    <View style={styles.eventCardFooter}>
                      <Text style={styles.eventCardTime}>
                        {new Date(event.timestamp).toLocaleTimeString(undefined, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                      {isSimulated && (
                        <View style={styles.simulatedBadge}>
                          <Text style={styles.simulatedBadgeText}>SIMULATED</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* Footer Back */}
          <TouchableOpacity style={[styles.buttonSecondary, { marginTop: 20 }]} onPress={() => setCurrentScreen('home')}>
            <Text style={styles.buttonSecondaryText}>Back Home</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  };

  // Nav Router state switcher
  const renderScreen = () => {
    switch (currentScreen) {
      case 'splash':
        return renderSplash();
      case 'permissions':
        return renderPermissions();
      case 'home':
        return renderHome();
      case 'active_drive':
        return renderActiveDrive();
      case 'summary':
        return renderSummary();
      case 'history':
        return renderHistory();
      case 'details':
        return renderDetails();
      default:
        return renderHome();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0F1115" />
      {renderScreen()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F1115', // Sleek ultra-dark gray/black
  },
  screenScroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
  },
  header: {
    marginTop: 20,
    marginBottom: 24,
  },
  headerWelcome: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#A0A5B0',
    marginTop: 4,
  },
  // Buttons
  buttonPrimary: {
    backgroundColor: '#FBC8B2', // Warm Peach Accent
    borderRadius: 14,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  buttonPrimaryText: {
    color: '#0F1115',
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonSecondary: {
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#30333A',
    borderRadius: 14,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  buttonSecondaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDanger: {
    backgroundColor: '#E74C3C',
    borderRadius: 14,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  startDriveButton: {
    marginTop: 24,
    marginBottom: 32,
  },
  // Splash Screen
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F1115',
  },
  splashLogoContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  shieldWrapper: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#1E2025',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#30333A',
  },
  splashTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  splashSubtitle: {
    fontSize: 15,
    color: '#FBC8B2',
    marginTop: 8,
    opacity: 0.8,
  },
  splashLoaderContainer: {
    marginBottom: 60,
    alignItems: 'center',
  },
  splashLoaderText: {
    color: '#A0A5B0',
    fontSize: 13,
    marginTop: 12,
  },
  // Permissions Screen
  permissionsContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  permissionCard: {
    backgroundColor: '#1E2024',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  shieldWrapperLarge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#2A2D35',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  permissionHeading: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 10,
  },
  permissionDescription: {
    fontSize: 14,
    color: '#A0A5B0',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  permissionList: {
    marginBottom: 28,
  },
  permissionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  permissionIcon: {
    marginRight: 16,
  },
  permissionItemTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  permissionItemDesc: {
    fontSize: 12,
    color: '#A0A5B0',
    marginTop: 2,
  },
  // Home Dashboard Screen
  scoreSummaryCard: {
    backgroundColor: '#1E2024',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D3035',
    marginBottom: 24,
  },
  scoreSummaryLeft: {
    flex: 1,
    alignItems: 'center',
  },
  scoreSummaryRight: {
    flex: 1,
    paddingLeft: 20,
  },
  dividerVertical: {
    width: 1,
    height: 90,
    backgroundColor: '#2D3035',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#A0A5B0',
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  summaryScoreNumber: {
    fontSize: 54,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  ratingBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  ratingBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  statBox: {
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#A0A5B0',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 2,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  viewAllText: {
    color: '#FBC8B2',
    fontSize: 13,
    fontWeight: '600',
  },
  lastDriveCard: {
    backgroundColor: '#1E2024',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  lastDriveLeft: {},
  lastDriveDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  lastDriveTime: {
    fontSize: 13,
    color: '#A0A5B0',
    marginTop: 4,
  },
  lastDriveRight: {
    alignItems: 'flex-end',
  },
  lastDriveScore: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  lastDriveRating: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  emptyStateCard: {
    backgroundColor: '#16181C',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2D3035',
    borderStyle: 'dashed',
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptyStateDesc: {
    fontSize: 13,
    color: '#A0A5B0',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  // Active Drive Screen
  activeDriveContainer: {
    flex: 1,
    backgroundColor: '#0F1115',
  },
  activeHeader: {
    padding: 24,
    alignItems: 'center',
    marginTop: 10,
  },
  pulseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2024',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  pulseIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2ECC71',
    marginRight: 8,
  },
  activeDrivingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  activeTimerText: {
    fontSize: 50,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 12,
    fontVariant: ['tabular-nums'],
  },
  activeScoreContainer: {
    alignItems: 'center',
    marginVertical: 10,
  },
  sensorsGrid: {
    backgroundColor: '#1E2024',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2C2F36',
  },
  sensorItemCard: {
    borderBottomWidth: 1,
    borderBottomColor: '#2D3035',
    paddingBottom: 10,
  },
  sensorCardTitle: {
    fontSize: 12,
    color: '#A0A5B0',
    marginBottom: 6,
    fontWeight: '600',
  },
  sensorValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sensorValueText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  // Simulation Panel
  simulatorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  simulatorTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FBC8B2',
  },
  simulatorSubtitle: {
    fontSize: 12,
    color: '#A0A5B0',
    lineHeight: 18,
    marginBottom: 14,
  },
  simulatorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  simulatorButton: {
    width: '33.33%',
    padding: 8,
    backgroundColor: '#1E2024',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#30333A',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
    paddingVertical: 12,
  },
  simulatorButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  simulatorPenaltyText: {
    color: '#A0A5B0',
    fontSize: 9,
    marginTop: 2,
  },
  activeEventCard: {
    backgroundColor: '#1E2024',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  eventCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventCardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  eventCardPenalty: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#E74C3C',
  },
  eventCardDesc: {
    fontSize: 12,
    color: '#A0A5B0',
    marginTop: 4,
    lineHeight: 16,
  },
  eventCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  eventCardTime: {
    fontSize: 10,
    color: '#606570',
  },
  simulatedBadge: {
    backgroundColor: '#2A2D35',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  simulatedBadgeText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#FBC8B2',
  },
  activeFooterActions: {
    padding: 16,
    backgroundColor: '#0F1115',
    borderTopWidth: 1,
    borderTopColor: '#1E2024',
  },
  // Summary Screen
  summaryTitleContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  summaryHeading: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  summarySubheading: {
    fontSize: 14,
    color: '#A0A5B0',
    marginTop: 4,
  },
  summaryCircularContainer: {
    alignItems: 'center',
    marginVertical: 14,
  },
  statsSummaryGrid: {
    backgroundColor: '#1E2024',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#2D3035',
    marginBottom: 24,
  },
  summaryStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryStatLabel: {
    fontSize: 12,
    color: '#A0A5B0',
  },
  summaryStatValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 4,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  feedbackBodyCard: {
    backgroundColor: '#1E2024',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  feedbackText: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 22,
  },
  breakdownList: {
    backgroundColor: '#1E2024',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3035',
  },
  breakdownItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 10,
  },
  breakdownItemName: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  breakdownItemCount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  chartContainerCard: {
    backgroundColor: '#1E2024',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  summaryFooterActions: {
    marginTop: 10,
    marginBottom: 30,
  },
  // History Screen
  historyContainer: {
    flex: 1,
    backgroundColor: '#0F1115',
  },
  navigationHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2024',
    marginTop: 10,
  },
  backButton: {
    padding: 4,
  },
  navHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  clearAllButton: {
    padding: 4,
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: '#1E2024',
    margin: 16,
    borderRadius: 10,
    padding: 4,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  filterTabActive: {
    backgroundColor: '#FBC8B2',
  },
  filterTabText: {
    color: '#A0A5B0',
    fontSize: 12,
    fontWeight: '600',
  },
  filterTabTextActive: {
    color: '#0F1115',
  },
  // Details Screen
  detailsContainer: {
    flex: 1,
    backgroundColor: '#0F1115',
  },
  detailsHeaderBanner: {
    alignItems: 'center',
    marginTop: 10,
  },
  detailsDateText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  detailsTimeText: {
    fontSize: 13,
    color: '#A0A5B0',
    marginTop: 4,
  },
  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#1E2024',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2D3035',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalDescription: {
    fontSize: 14,
    color: '#A0A5B0',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
  },
  modalButtonSecondary: {
    flex: 1,
    height: 48,
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#30333A',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  modalButtonSecondaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  modalButtonPrimary: {
    flex: 1,
    height: 48,
    backgroundColor: '#FBC8B2',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalButtonPrimaryDanger: {
    flex: 1,
    height: 48,
    backgroundColor: '#E74C3C',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalButtonPrimaryText: {
    color: '#0F1115',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
