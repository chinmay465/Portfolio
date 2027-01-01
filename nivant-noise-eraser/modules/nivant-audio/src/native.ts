import { requireNativeModule, requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { NivantAudioApi, NivantPlayerViewProps } from './types';

export const NivantAudio = requireNativeModule<NivantAudioApi>('NivantAudio');
export const NivantPlayerView: ComponentType<NivantPlayerViewProps> = requireNativeView('NivantAudio');
