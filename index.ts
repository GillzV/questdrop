import { registerRootComponent } from 'expo';

// Background location task must be registered before the app starts.
import './src/tracking';
import App from './App';

registerRootComponent(App);
