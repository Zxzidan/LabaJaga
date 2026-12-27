import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { MarginZones, Radii } from '@/constants/theme';
import { type MarginZone } from '@/types/domain';

interface MarginZonePillProps {
  zone: MarginZone;
  compact?: boolean;
}

export function MarginZonePill({ zone, compact = false }: MarginZonePillProps) {
  const token = MarginZones[zone];
  const iconName: 'shield-check' | 'alert-circle' | 'alert-octagon' =
    zone === 'AMAN' ? 'shield-check' : zone === 'WASPADA' ? 'alert-circle' : 'alert-octagon';

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: token.bg,
          borderColor: token.border,
          paddingVertical: compact ? 3 : 5,
          paddingHorizontal: compact ? 8 : 11,
        },
      ]}>
      <MaterialCommunityIcons name={iconName} size={compact ? 12 : 14} color={token.text} />
      <Text style={[styles.label, { color: token.text, fontSize: compact ? 10 : 11 }]}>
        {token.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radii.pill,
    alignSelf: 'flex-start',
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
