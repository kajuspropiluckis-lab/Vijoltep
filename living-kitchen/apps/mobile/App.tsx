import { toLoadState, type LoadState, type PantryItem } from '@living-kitchen/contracts';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { services } from './src/services';

// Placeholder that proves the wiring. UI replaces it.
export default function App() {
  const [pantry, setPantry] = useState<LoadState<PantryItem[]>>({ status: 'loading' });

  useEffect(() => {
    services.pantry.getPantryItems().then((result) => setPantry(toLoadState(result)));
  }, []);

  return (
    <View style={styles.container}>
      <Text>Living Kitchen</Text>
      <Text>{pantry.status === 'success' ? `${pantry.data.length} packages in the pantry` : pantry.status}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
