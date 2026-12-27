import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

export function AnimatedSplashOverlay() {
  return null;
}

export function AnimatedIcon() {
  return (
    <View style={styles.iconContainer}>
      <Image
        style={styles.image}
        source={require('@/assets/images/labajaga-logo.png')}
        contentFit="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    width: 112,
    height: 112,
    borderRadius: 26,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
