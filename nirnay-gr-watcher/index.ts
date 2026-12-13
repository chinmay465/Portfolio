import { registerRootComponent } from 'expo';

// Defines the background alert check at startup, as expo-task-manager requires (no-op on web).
import './src/data/background';
import App from './App';

registerRootComponent(App);
