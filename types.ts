export enum VoiceName {
  Kore = 'Kore',
  Puck = 'Puck',
  Charon = 'Charon',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr',
}

export interface TTSRequest {
  text: string;
  voice: VoiceName;
}

export interface TTSResponse {
  audioData: string; // Base64 encoded PCM
}