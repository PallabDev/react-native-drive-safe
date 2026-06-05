import React from 'react';
import { View, Dimensions, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';

interface DataPoint {
  timestamp: number;
  score: number;
}

interface LineChartProps {
  data: DataPoint[];
  width?: number;
  height?: number;
}

export const LineChart: React.FC<LineChartProps> = ({
  data,
  width = Dimensions.get('window').width - 48,
  height = 100,
}) => {
  // If data is empty or too small, render mock/static straight line
  const activeData = data.length > 1 ? data : [{ timestamp: 0, score: 100 }, { timestamp: 1, score: 100 }];

  const minScore = 0;
  const maxScore = 100;
  const scoreRange = maxScore - minScore;

  const pointsCount = activeData.length;
  
  // Calculate SVG Coordinates
  const svgPoints = activeData.map((d, i) => {
    const x = (i / (pointsCount - 1)) * width;
    // In SVG, 0 y-coordinate is at the top, so we invert it
    const y = height - ((d.score - minScore) / scoreRange) * (height - 10) - 5;
    return { x, y };
  });

  // Create SVG path string
  let pathD = '';
  if (svgPoints.length > 0) {
    pathD = `M ${svgPoints[0].x} ${svgPoints[0].y}`;
    
    // Draw smooth bezier curves
    for (let i = 0; i < svgPoints.length - 1; i++) {
      const p0 = svgPoints[i];
      const p1 = svgPoints[i + 1];
      const cpX1 = p0.x + (p1.x - p0.x) / 2;
      const cpY1 = p0.y;
      const cpX2 = p0.x + (p1.x - p0.x) / 2;
      const cpY2 = p1.y;
      pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
    }
  }

  // Create closed area path for gradient fill
  const areaD = pathD
    ? `${pathD} L ${width} ${height} L 0 ${height} Z`
    : '';

  return (
    <View style={[styles.container, { width, height }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FBC8B2" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#FBC8B2" stopOpacity="0.0" />
          </LinearGradient>
        </Defs>

        {/* Gradient fill */}
        {areaD ? <Path d={areaD} fill="url(#chartGradient)" /> : null}

        {/* Stroke Line */}
        {pathD ? (
          <Path
            d={pathD}
            fill="none"
            stroke="#FBC8B2"
            strokeWidth={3}
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
