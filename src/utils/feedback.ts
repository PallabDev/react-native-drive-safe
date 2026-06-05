import { DrivingEvent, EventType } from './detection';

export function getAIFeedback(score: number, events: DrivingEvent[]): string {
  if (events.length === 0 && score === 100) {
    return "Outstanding drive! You maintained perfect control, anticipated traffic, and kept your device securely docked. Keep driving like this to maximize your safety rating and fuel efficiency.";
  }

  const counts: Record<EventType, number> = {
    harsh_braking: 0,
    harsh_acceleration: 0,
    sharp_turn: 0,
    aggressive_steering: 0,
    excessive_movement: 0,
    phone_handling: 0,
  };

  events.forEach(event => {
    counts[event.type]++;
  });

  const feedbackPoints: string[] = [];

  if (counts.phone_handling > 0) {
    feedbackPoints.push(
      `Your phone was handled ${counts.phone_handling} time${counts.phone_handling > 1 ? 's' : ''} during the drive. Distracted driving is the leading cause of incidents. Try placing the phone in a dashboard mount before starting.`
    );
  }

  if (counts.harsh_braking > 0) {
    feedbackPoints.push(
      `Detected ${counts.harsh_braking} instance${counts.harsh_braking > 1 ? 's' : ''} of harsh braking. This often happens due to tailgating or sudden stops. Increase your following distance to give yourself more time to react.`
    );
  }

  if (counts.harsh_acceleration > 0) {
    feedbackPoints.push(
      `Harsh acceleration occurred ${counts.harsh_acceleration} time${counts.harsh_acceleration > 1 ? 's' : ''}. Smooth acceleration not only makes the ride safer but also improves fuel economy by up to 15%.`
    );
  }

  if (counts.sharp_turn > 0 || counts.aggressive_steering > 0) {
    const totalSteering = counts.sharp_turn + counts.aggressive_steering;
    feedbackPoints.push(
      `We detected aggressive cornering or steering ${totalSteering} time${totalSteering > 1 ? 's' : ''}. Entering turns too fast increases rollover risks and tyre wear. Try to slow down before you start steering.`
    );
  }

  if (counts.excessive_movement > 0) {
    feedbackPoints.push(
      `Your phone experienced high vibration or sliding. Double-check that your phone mount is rigid and positioned correctly, as loose phones can create distractions and false alerts.`
    );
  }

  if (feedbackPoints.length === 0) {
    if (score >= 90) {
      return "Excellent drive! Minor vibrations were detected, but overall your acceleration, steering, and braking were exceptionally smooth. Keep up the great work!";
    } else if (score >= 75) {
      return "Good drive. There were a few minor events, but overall you showed safe driving habits. Smooth out your acceleration and cornering to reach an Excellent rating.";
    } else {
      return "A decent effort, but there is significant room for improvement. Focus on keeping your device securely docked, avoiding phone usage, and anticipating stops earlier to reduce harsh braking events.";
    }
  }

  // Combine points dynamically
  const intro = score >= 90 
    ? "Excellent driving score!" 
    : score >= 75 
    ? "Good driving session, but with a few areas to polish:" 
    : "Review your driving session details below to improve your safety score:";

  return `${intro}\n\n${feedbackPoints.map(point => `• ${point}`).join('\n\n')}`;
}

export function getSafetyRating(score: number): { label: string; color: string; feedbackColor: string } {
  if (score >= 90) {
    return { label: 'Excellent', color: '#FBC8B2', feedbackColor: '#2ECC71' };
  } else if (score >= 75) {
    return { label: 'Good', color: '#FBC8B2', feedbackColor: '#F1C40F' };
  } else if (score >= 60) {
    return { label: 'Fair', color: '#E67E22', feedbackColor: '#E67E22' };
  } else {
    return { label: 'Poor', color: '#E74C3C', feedbackColor: '#E74C3C' };
  }
}
export type { DrivingEvent };
export type { EventType };
