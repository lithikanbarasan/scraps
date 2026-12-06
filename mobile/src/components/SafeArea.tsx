import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

// SafeAreaView comes from a third-party library, so it needs Uniwind's wrapper to accept className.
export const SafeAreaView = withUniwind(RNSafeAreaView);
